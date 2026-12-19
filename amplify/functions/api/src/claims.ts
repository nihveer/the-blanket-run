import { createHash, randomUUID } from 'node:crypto'
import { assertClaimTransition } from '../../../../shared/domain/stateMachines'
import { ITEM_LABEL } from '../../../../shared/domain/types'
import type {
  ActivityEvent,
  ActivityType,
  Bundle,
  Claim,
  ShelterNeed,
} from '../../../../shared/domain/types'
import type { ClaimCreate } from '../../../../shared/schemas'
import type { Actor } from './auth'
import { DomainError } from './errors'
import { bundleItem, claimItem, eventItem, pk } from './keys'
import type { Item } from './keys'
import * as repo from './repo'
import { getStore } from './store'
import { TransactionCancelled, describeCond } from './tx'
import type { TxOp } from './tx'

/** One line of the "Under the hood" panel: what the server asked DynamoDB, and what it said. */
export interface TraceStep {
  kind: 'read' | 'write' | 'outcome'
  title: string
  detail?: string
  status: 'ok' | 'failed' | 'rolled_back'
}

export interface ClaimResult {
  data: Record<string, unknown>
  status: number
  trace: TraceStep[]
}

const IDEMPOTENCY_TTL_SECONDS = 48 * 60 * 60
const MAX_ATTEMPTS = 3

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function mkEvent(
  type: ActivityType,
  actor: Pick<Actor, 'name' | 'isCoordinator'>,
  summary: string,
  entityIds: Record<string, string>,
  at: string,
): ActivityEvent {
  return {
    eventId: randomUUID(),
    type,
    actorName: actor.name,
    actorRole: actor.isCoordinator ? 'COORDINATOR' : 'VOLUNTEER',
    entityIds,
    summary,
    occurredAt: at,
  }
}

/** Renders the planned transaction, marking which operation DynamoDB rejected. */
export function transactionTrace(ops: TxOp[], failedIndex?: number): TraceStep[] {
  return ops.map((op, i) => {
    const target = op.kind === 'put' ? String(op.item.PK) : op.pk
    const cond = op.when.length ? op.when.map(describeCond).join(' AND ') : 'no condition'
    const verb = op.kind === 'put' ? 'Put' : 'Update'
    const status: TraceStep['status'] =
      failedIndex === undefined ? 'ok' : i === failedIndex ? 'failed' : 'rolled_back'
    return {
      kind: 'write' as const,
      title: `${verb} ${op.label}`,
      detail: `${target} · if ${cond}`,
      status,
    }
  })
}

export async function createClaim(
  actor: Actor,
  input: ClaimCreate,
  opts: { isSimulation?: boolean } = {},
): Promise<ClaimResult> {
  const store = getStore()
  // Race Lab: don't write one feed entry per losing racer; the run is logged once instead.
  const quiet = opts.isSimulation === true
  const requestHash = createHash('sha256').update(`${input.bundleId}|${input.needId}`).digest('hex')
  const idemKey = pk.idempotency(actor.volunteerId, input.idempotencyKey)

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const trace: TraceStep[] = []

    // 1. Idempotency: a retry of the same request returns the original result.
    const prior = await store.get(idemKey)
    if (prior) return replay(prior, requestHash, trace)
    trace.push({
      kind: 'read',
      title: 'Get idempotency key',
      detail: 'not seen before',
      status: 'ok',
    })

    // 2. Strongly consistent reads, used for friendly errors. The transaction is the real guard.
    const [bundle, need] = await Promise.all([
      repo.getBundle(input.bundleId),
      repo.getNeed(input.needId),
    ])
    if (!bundle) throw new DomainError('NOT_FOUND', 'That bundle does not exist.')
    if (!need) throw new DomainError('NOT_FOUND', 'That shelter need does not exist.')
    const shelter = await repo.getShelter(need.shelterId)
    trace.push({
      kind: 'read',
      title: 'Get bundle and need (strongly consistent)',
      detail: `${bundle.label} is ${bundle.status}; need has ${need.remaining} remaining`,
      status: 'ok',
    })

    if (bundle.itemType !== need.itemType) {
      throw new DomainError(
        'ITEM_TYPE_MISMATCH',
        'That bundle holds a different item than the shelter asked for.',
      )
    }
    // A bundle that is not AVAILABLE is deliberately NOT rejected here: the transaction below is
    // the real guard, so a stale screen gets DynamoDB's own ConditionalCheckFailed at item 0.
    if (need.isCancelled) throw await rejected('NEED_NOT_ACTIVE', actor, bundle, trace, quiet)
    if (bundle.quantity > need.remaining) {
      throw await rejected('NEED_CAPACITY_EXCEEDED', actor, bundle, trace, quiet)
    }

    // 3. One all-or-nothing transaction.
    const now = new Date().toISOString()
    const claim: Claim = {
      claimId: randomUUID(),
      bundleId: bundle.bundleId,
      pointId: bundle.pointId,
      needId: need.needId,
      shelterId: need.shelterId,
      itemType: bundle.itemType,
      quantity: bundle.quantity,
      volunteerId: actor.volunteerId,
      volunteerName: actor.name,
      status: 'CLAIMED',
      isSimulation: opts.isSimulation === true,
      createdAt: now,
      updatedAt: now,
      version: 1,
    }
    const reservedBundle: Bundle = {
      ...bundle,
      status: 'RESERVED',
      claimId: claim.claimId,
      version: bundle.version + 1,
      updatedAt: now,
    }
    const event = mkEvent(
      'CLAIM_CREATED',
      actor,
      `${quiet ? '🧪 Simulation · ' : ''}${actor.name} claimed ${bundle.label} (${bundle.quantity} ${ITEM_LABEL[bundle.itemType]}) for ${shelter?.name ?? 'a shelter'}.`,
      { claimId: claim.claimId, bundleId: bundle.bundleId, needId: need.needId },
      now,
    )
    const ops: TxOp[] = [
      {
        kind: 'put',
        label: `bundle ${bundle.label} -> RESERVED`,
        item: bundleItem(reservedBundle),
        when: [
          { attr: 'status', op: 'eq', value: 'AVAILABLE' },
          { attr: 'version', op: 'eq', value: bundle.version },
        ],
      },
      {
        kind: 'update',
        label: 'shelter need: reserved +, remaining -',
        pk: pk.need(need.needId),
        when: [
          { attr: 'isCancelled', op: 'eq', value: false },
          { attr: 'remaining', op: 'gte', value: bundle.quantity },
        ],
        add: { reserved: bundle.quantity, remaining: -bundle.quantity, version: 1 },
        set: { updatedAt: now },
      },
      {
        kind: 'put',
        label: 'claim (CLAIMED)',
        item: claimItem(claim),
        when: [{ attr: 'PK', op: 'notExists' }],
      },
      {
        kind: 'put',
        label: 'idempotency record',
        item: {
          PK: idemKey,
          SK: 'META',
          entityType: 'IDEMP',
          requestHash,
          claimId: claim.claimId,
          volunteerId: actor.volunteerId,
          expiresAt: Math.floor(Date.now() / 1000) + IDEMPOTENCY_TTL_SECONDS,
        },
        when: [{ attr: 'PK', op: 'notExists' }],
      },
      {
        kind: 'put',
        label: 'activity event',
        item: eventItem(event),
        when: [{ attr: 'PK', op: 'notExists' }],
      },
    ]

    try {
      await store.transact(ops)
    } catch (err) {
      if (!(err instanceof TransactionCancelled)) throw err
      const failure = await interpretClaimFailure(err, ops, trace, {
        actor,
        bundle,
        need,
        requestHash,
        idemKey,
        quiet,
      })
      if (failure === 'retry' && attempt < MAX_ATTEMPTS) {
        await sleep(15 * attempt + Math.floor(Math.random() * 25))
        continue
      }
      if (failure instanceof DomainError) throw failure
      throw new DomainError('VERSION_CONFLICT', 'The system is busy. Please try again.')
    }

    trace.push(...transactionTrace(ops))
    trace.push({
      kind: 'outcome',
      title: 'Transaction committed',
      detail: 'All 5 writes applied atomically.',
      status: 'ok',
    })
    return {
      status: 201,
      trace,
      data: {
        claim,
        bundle: reservedBundle,
        need: {
          ...need,
          reserved: need.reserved + bundle.quantity,
          remaining: need.remaining - bundle.quantity,
          version: need.version + 1,
        },
        idempotentReplay: false,
      },
    }
  }
  throw new DomainError('VERSION_CONFLICT', 'The system is busy. Please try again.')
}

async function replay(prior: Item, requestHash: string, trace: TraceStep[]): Promise<ClaimResult> {
  if (prior.requestHash !== requestHash) {
    throw new DomainError(
      'IDEMPOTENCY_KEY_REUSED',
      'That request key was already used for a different claim.',
      { trace },
    )
  }
  const claim = await repo.getClaim(String(prior.claimId))
  trace.push({
    kind: 'outcome',
    title: 'Idempotent replay',
    detail: 'Same key and same request: the original claim is returned. Nothing is written twice.',
    status: 'ok',
  })
  return { status: 200, trace, data: { claim, idempotentReplay: true } }
}

/** A rule failure found before writing. Records the rejection in the feed (best effort). */
async function rejected(
  code: 'BUNDLE_NOT_AVAILABLE' | 'NEED_CAPACITY_EXCEEDED' | 'NEED_NOT_ACTIVE',
  actor: Actor,
  bundle: Bundle,
  trace: TraceStep[],
  quiet = false,
): Promise<DomainError> {
  const err = new DomainError(code, undefined, {
    trace: [...trace, { kind: 'outcome', title: `Rejected: ${code}`, status: 'failed' }],
  })
  if (!quiet) await recordRejection(actor, bundle, err)
  return err
}

async function recordRejection(actor: Actor, bundle: Bundle, err: DomainError): Promise<void> {
  try {
    const at = new Date().toISOString()
    await getStore().putMany([
      eventItem(
        mkEvent(
          'CLAIM_REJECTED',
          actor,
          `${actor.name}'s claim on ${bundle.label} was rejected: ${err.message}`,
          { bundleId: bundle.bundleId },
          at,
        ),
      ),
    ])
  } catch {
    // The feed entry is a courtesy; never let it change the response.
  }
}

async function interpretClaimFailure(
  err: TransactionCancelled,
  ops: TxOp[],
  trace: TraceStep[],
  ctx: {
    actor: Actor
    bundle: Bundle
    need: ShelterNeed
    requestHash: string
    idemKey: string
    quiet: boolean
  },
): Promise<DomainError | 'retry'> {
  if (err.kind !== 'condition') return 'retry' // another transaction held the item
  // A double-click: our twin request already won. DynamoDB reports the first failing operation
  // (the bundle), so check the idempotency record before blaming the bundle. The loop replays it.
  const twin = await getStore().get(ctx.idemKey)
  if (twin && twin.requestHash === ctx.requestHash) return 'retry'
  const failedTrace = [...trace, ...transactionTrace(ops, err.failedIndex)]
  const fail = async (code: ConstructorParameters<typeof DomainError>[0], explain: string) => {
    failedTrace.push({
      kind: 'outcome',
      title: `Transaction cancelled: ${explain}`,
      detail: 'Nothing was written.',
      status: 'failed',
    })
    const e = new DomainError(code, undefined, { trace: failedTrace })
    if (code !== 'IDEMPOTENCY_KEY_REUSED' && !ctx.quiet)
      await recordRejection(ctx.actor, ctx.bundle, e)
    return e
  }
  switch (err.failedIndex) {
    case 0: {
      const fresh = await repo.getBundle(ctx.bundle.bundleId)
      if (fresh?.status === 'AVAILABLE') return 'retry' // only the version moved
      return await fail('BUNDLE_NOT_AVAILABLE', 'the bundle was claimed by someone else first')
    }
    case 1: {
      const fresh = await repo.getNeed(ctx.need.needId)
      return fresh?.isCancelled
        ? await fail('NEED_NOT_ACTIVE', 'the need was cancelled')
        : await fail('NEED_CAPACITY_EXCEEDED', 'the need no longer has room')
    }
    case 3: {
      const prior = await getStore().get(ctx.idemKey)
      if (prior && prior.requestHash === ctx.requestHash) return 'retry' // loop replays it
      return await fail('IDEMPOTENCY_KEY_REUSED', 'the request key was used for something else')
    }
    default:
      return 'retry'
  }
}

/** Release a claim before pickup. Owner or coordinator. */
export async function releaseClaim(
  actor: Actor,
  claimId: string,
  opts: { isSimulation?: boolean } = {},
): Promise<ClaimResult> {
  const store = getStore()
  const claim = await repo.getClaim(claimId)
  if (!claim) throw new DomainError('NOT_FOUND', 'That run does not exist.')
  if (!actor.isCoordinator && claim.volunteerId !== actor.volunteerId) {
    throw new DomainError('FORBIDDEN', 'You can only release your own runs.')
  }
  assertClaimTransition(claim.status, 'RELEASED') // INVALID_TRANSITION unless still CLAIMED

  const [bundle, need] = await Promise.all([
    repo.getBundle(claim.bundleId),
    repo.getNeed(claim.needId),
  ])
  if (!bundle || !need) throw new DomainError('INTERNAL')

  const now = new Date().toISOString()
  const released: Claim = {
    ...claim,
    status: 'RELEASED',
    updatedAt: now,
    version: claim.version + 1,
  }
  const { claimId: _dropped, ...bundleBase } = bundle
  const freed: Bundle = {
    ...bundleBase,
    status: 'AVAILABLE',
    version: bundle.version + 1,
    updatedAt: now,
  }
  const event = mkEvent(
    'CLAIM_RELEASED',
    actor,
    `${opts.isSimulation ? '🧪 Simulation · ' : ''}${actor.name} released ${bundle.label}; it is available again.`,
    { claimId: claim.claimId, bundleId: bundle.bundleId, needId: need.needId },
    now,
  )
  const ops: TxOp[] = [
    {
      kind: 'put',
      label: 'claim -> RELEASED',
      item: claimItem(released),
      when: [
        { attr: 'status', op: 'eq', value: 'CLAIMED' },
        { attr: 'version', op: 'eq', value: claim.version },
      ],
    },
    {
      kind: 'put',
      label: `bundle ${bundle.label} -> AVAILABLE`,
      item: bundleItem(freed),
      when: [
        { attr: 'status', op: 'eq', value: 'RESERVED' },
        { attr: 'claimId', op: 'eq', value: claim.claimId },
      ],
    },
    {
      kind: 'update',
      label: 'shelter need: reserved -, remaining +',
      pk: pk.need(need.needId),
      when: [{ attr: 'reserved', op: 'gte', value: claim.quantity }],
      add: { reserved: -claim.quantity, remaining: claim.quantity, version: 1 },
      set: { updatedAt: now },
    },
    {
      kind: 'put',
      label: 'activity event',
      item: eventItem(event),
      when: [{ attr: 'PK', op: 'notExists' }],
    },
  ]

  try {
    await store.transact(ops)
  } catch (err) {
    if (!(err instanceof TransactionCancelled)) throw err
    // Something changed under us (a pickup, an auto-release, a double click): say which.
    const fresh = await repo.getClaim(claimId)
    if (fresh && fresh.status !== 'CLAIMED') assertClaimTransition(fresh.status, 'RELEASED')
    throw new DomainError('VERSION_CONFLICT', undefined, {
      trace: transactionTrace(ops, err.failedIndex),
    })
  }
  return {
    status: 200,
    trace: transactionTrace(ops),
    data: {
      claim: released,
      bundle: freed,
      need: {
        ...need,
        reserved: need.reserved - claim.quantity,
        remaining: need.remaining + claim.quantity,
        version: need.version + 1,
      },
    },
  }
}
