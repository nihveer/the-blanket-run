import { randomUUID } from 'node:crypto'
import { distanceKm, roundKm } from '../../../../shared/domain/derive'
import { assertClaimTransition } from '../../../../shared/domain/stateMachines'
import { ITEM_LABEL, PRIORITY_RANK } from '../../../../shared/domain/types'
import type { ActivityEvent, Bundle, Claim } from '../../../../shared/domain/types'
import type { Actor } from './auth'
import { mkEvent, transactionTrace } from './claims'
import type { ClaimResult } from './claims'
import { DomainError } from './errors'
import { bundleItem, claimItem, eventItem, pk } from './keys'
import * as repo from './repo'
import { getStore } from './store'
import { TransactionCancelled } from './tx'
import type { TxOp } from './tx'

/**
 * The run after the claim: pickup -> deliver, and the two ways out of NEEDS_REVIEW
 * (redirect to another shelter, or return the goods to the collection point).
 * Every step is one conditional transaction; the claim and its bundle always move together.
 */

type Access = 'owner' | 'ownerOrCoordinator'

async function loadClaim(actor: Actor, claimId: string, access: Access): Promise<Claim> {
  const claim = await repo.getClaim(claimId)
  if (!claim) throw new DomainError('NOT_FOUND', 'That run does not exist.')
  const isOwner = claim.volunteerId === actor.volunteerId
  if (!isOwner && !(access === 'ownerOrCoordinator' && actor.isCoordinator)) {
    throw new DomainError('FORBIDDEN', 'Only the volunteer on this run can do that.')
  }
  return claim
}

async function loadBundle(claim: Claim): Promise<Bundle> {
  const bundle = await repo.getBundle(claim.bundleId)
  if (!bundle) throw new DomainError('INTERNAL')
  return bundle
}

/** Friendlier wording for the common "the world changed under you" cases. */
function explainState(claim: Claim, wanted: string): DomainError {
  if (claim.status === 'AUTO_RELEASED') {
    return new DomainError(
      'INVALID_TRANSITION',
      'This run was released because the shelter reduced its need. Pick another run.',
      { from: claim.status, to: wanted },
    )
  }
  if (claim.status === 'NEEDS_REVIEW') {
    return new DomainError(
      'INVALID_TRANSITION',
      'The shelter changed its need while you were on the way. Redirect the bundle or return it first.',
      { from: claim.status, to: wanted },
    )
  }
  return new DomainError('INVALID_TRANSITION', undefined, { from: claim.status, to: wanted })
}

/** Runs the transaction; on a cancelled condition, re-reads and explains what changed. */
async function commit(
  ops: TxOp[],
  claimId: string,
  expectedFrom: Claim['status'],
  wanted: string,
  onCondition?: (
    err: TransactionCancelled,
    fresh: Claim | undefined,
  ) => Promise<DomainError | null>,
): Promise<void> {
  try {
    await getStore().transact(ops)
  } catch (err) {
    if (!(err instanceof TransactionCancelled)) throw err
    const fresh = await repo.getClaim(claimId)
    const custom = onCondition ? await onCondition(err, fresh) : null
    if (custom) throw custom
    const trace = transactionTrace(ops, err.failedIndex)
    // The claim moved on (auto-released, flagged, double tap): say exactly what happened.
    if (fresh && fresh.status !== expectedFrom) {
      const e = explainState(fresh, wanted)
      throw new DomainError(e.code, e.message, { ...e.details, trace })
    }
    throw new DomainError('VERSION_CONFLICT', undefined, { trace })
  }
}

// --- pickup -----------------------------------------------------------------------------------

export async function pickupClaim(actor: Actor, claimId: string): Promise<ClaimResult> {
  const claim = await loadClaim(actor, claimId, 'owner')
  if (claim.status !== 'CLAIMED') throw explainState(claim, 'PICKED_UP')
  assertClaimTransition(claim.status, 'PICKED_UP')
  const bundle = await loadBundle(claim)
  const [point, need] = await Promise.all([
    repo.getPoint(claim.pointId),
    repo.getNeed(claim.needId),
  ])

  const now = new Date().toISOString()
  const picked: Claim = {
    ...claim,
    status: 'PICKED_UP',
    pickedUpAt: now,
    updatedAt: now,
    version: claim.version + 1,
  }
  const inTransit: Bundle = {
    ...bundle,
    status: 'IN_TRANSIT',
    version: bundle.version + 1,
    updatedAt: now,
  }
  const ops: TxOp[] = [
    {
      kind: 'put',
      label: 'claim -> PICKED_UP',
      item: claimItem(picked),
      when: [
        { attr: 'status', op: 'eq', value: 'CLAIMED' },
        { attr: 'version', op: 'eq', value: claim.version },
      ],
    },
    {
      kind: 'put',
      label: `bundle ${bundle.label} -> IN_TRANSIT`,
      item: bundleItem(inTransit),
      when: [
        { attr: 'status', op: 'eq', value: 'RESERVED' },
        { attr: 'claimId', op: 'eq', value: claim.claimId },
      ],
    },
    eventOp(
      mkEvent(
        'CLAIM_PICKED_UP',
        actor,
        `${actor.name} picked up ${bundle.label} at ${point?.name ?? 'the collection point'}.`,
        { claimId: claim.claimId, bundleId: bundle.bundleId, needId: claim.needId },
        now,
      ),
    ),
  ]
  await commit(ops, claimId, 'CLAIMED', 'PICKED_UP')
  return {
    status: 200,
    trace: transactionTrace(ops),
    data: { claim: picked, bundle: inTransit, need },
  }
}

// --- deliver ----------------------------------------------------------------------------------

export async function deliverClaim(actor: Actor, claimId: string): Promise<ClaimResult> {
  const claim = await loadClaim(actor, claimId, 'owner')
  if (claim.status === 'DELIVERED') return alreadyDelivered(claim)
  if (claim.status !== 'PICKED_UP') throw explainState(claim, 'DELIVERED')
  const bundle = await loadBundle(claim)
  const [need, shelter] = await Promise.all([
    repo.getNeed(claim.needId),
    repo.getShelter(claim.shelterId),
  ])
  if (!need) throw new DomainError('INTERNAL')

  const now = new Date().toISOString()
  const delivered: Claim = {
    ...claim,
    status: 'DELIVERED',
    deliveredAt: now,
    updatedAt: now,
    version: claim.version + 1,
  }
  const doneBundle: Bundle = {
    ...bundle,
    status: 'DELIVERED',
    version: bundle.version + 1,
    updatedAt: now,
  }
  const ops: TxOp[] = [
    {
      kind: 'put',
      label: 'claim -> DELIVERED',
      item: claimItem(delivered),
      when: [
        { attr: 'status', op: 'eq', value: 'PICKED_UP' },
        { attr: 'version', op: 'eq', value: claim.version },
      ],
    },
    {
      kind: 'put',
      label: `bundle ${bundle.label} -> DELIVERED`,
      item: bundleItem(doneBundle),
      when: [
        { attr: 'status', op: 'eq', value: 'IN_TRANSIT' },
        { attr: 'claimId', op: 'eq', value: claim.claimId },
      ],
    },
    {
      kind: 'update',
      label: 'shelter need: reserved -, fulfilled +',
      pk: pk.need(need.needId),
      when: [{ attr: 'reserved', op: 'gte', value: claim.quantity }],
      add: { reserved: -claim.quantity, fulfilled: claim.quantity, version: 1 },
      set: { updatedAt: now },
    },
    eventOp(
      mkEvent(
        'CLAIM_DELIVERED',
        actor,
        `${actor.name} delivered ${bundle.label} (${claim.quantity} ${ITEM_LABEL[claim.itemType]}) to ${shelter?.name ?? 'the shelter'}.`,
        { claimId: claim.claimId, bundleId: bundle.bundleId, needId: need.needId },
        now,
      ),
    ),
  ]
  try {
    await commit(ops, claimId, 'PICKED_UP', 'DELIVERED')
  } catch (err) {
    // A double-tapped "Delivered": the first tap won. Same answer, nothing counted twice.
    const fresh = await repo.getClaim(claimId)
    if (fresh?.status === 'DELIVERED' && fresh.volunteerId === actor.volunteerId) {
      return alreadyDelivered(fresh)
    }
    throw err
  }
  return {
    status: 200,
    trace: transactionTrace(ops),
    data: {
      claim: delivered,
      bundle: doneBundle,
      need: {
        ...need,
        reserved: need.reserved - claim.quantity,
        fulfilled: need.fulfilled + claim.quantity,
        version: need.version + 1,
      },
      alreadyProcessed: false,
    },
  }
}

function alreadyDelivered(claim: Claim): ClaimResult {
  return {
    status: 200,
    trace: [
      {
        kind: 'outcome',
        title: 'Already delivered',
        detail: 'This run was already marked delivered. Nothing was counted twice.',
        status: 'ok',
      },
    ],
    data: { claim, alreadyProcessed: true },
  }
}

// --- redirect and return ----------------------------------------------------------------------

/** Compatible needs with room for the whole bundle, most urgent then nearest first. */
export async function redirectOptions(actor: Actor, claimId: string) {
  const claim = await loadClaim(actor, claimId, 'ownerOrCoordinator')
  if (claim.status !== 'NEEDS_REVIEW') {
    throw new DomainError('INVALID_TRANSITION', 'Only runs waiting for review can be redirected.', {
      from: claim.status,
      to: 'PICKED_UP',
    })
  }
  const [needs, shelters] = await Promise.all([repo.listActiveNeeds(), repo.listShelters()])
  const shelterMap = new Map(shelters.map((s) => [s.shelterId, s]))
  const from = shelterMap.get(claim.shelterId)
  const items = needs
    .filter((n) => n.itemType === claim.itemType && n.remaining >= claim.quantity)
    .map((n) => {
      const s = shelterMap.get(n.shelterId)
      return {
        needId: n.needId,
        shelterId: n.shelterId,
        shelterName: s?.name ?? 'Shelter',
        areaLabel: s?.areaLabel,
        priority: n.priority,
        remaining: n.remaining,
        isOriginal: n.needId === claim.needId,
        approxKm: from && s ? roundKm(distanceKm(from, s)) : undefined,
      }
    })
    .sort(
      (a, b) =>
        PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
        (a.approxKm ?? 99) - (b.approxKm ?? 99),
    )
    .slice(0, 5)
  return { status: 200, data: { claim, items } }
}

export async function redirectClaim(
  actor: Actor,
  claimId: string,
  targetNeedId: string,
): Promise<ClaimResult> {
  const claim = await loadClaim(actor, claimId, 'ownerOrCoordinator')
  if (claim.status !== 'NEEDS_REVIEW') throw explainState(claim, 'PICKED_UP')
  assertClaimTransition(claim.status, 'PICKED_UP')
  const target = await repo.getNeed(targetNeedId)
  if (!target) throw new DomainError('NOT_FOUND', 'That shelter need does not exist.')
  if (target.itemType !== claim.itemType) {
    throw new DomainError('ITEM_TYPE_MISMATCH', 'That shelter needs a different item.')
  }
  if (target.isCancelled) throw new DomainError('NEED_NOT_ACTIVE')
  if (target.remaining < claim.quantity) throw new DomainError('NEED_CAPACITY_EXCEEDED')
  const [shelter, bundle] = await Promise.all([
    repo.getShelter(target.shelterId),
    loadBundle(claim),
  ])

  const now = new Date().toISOString()
  const { reviewReason: _cleared, ...rest } = claim
  const redirected: Claim = {
    ...rest,
    status: 'PICKED_UP',
    needId: target.needId,
    shelterId: target.shelterId,
    originalNeedId: claim.originalNeedId ?? claim.needId,
    updatedAt: now,
    version: claim.version + 1,
  }
  const ops: TxOp[] = [
    {
      kind: 'put',
      label: 'claim -> PICKED_UP (redirected)',
      item: claimItem(redirected),
      when: [
        { attr: 'status', op: 'eq', value: 'NEEDS_REVIEW' },
        { attr: 'version', op: 'eq', value: claim.version },
      ],
    },
    {
      kind: 'update',
      label: 'new shelter need: reserved +, remaining -',
      pk: pk.need(target.needId),
      when: [
        { attr: 'isCancelled', op: 'eq', value: false },
        { attr: 'itemType', op: 'eq', value: claim.itemType },
        { attr: 'remaining', op: 'gte', value: claim.quantity },
      ],
      add: { reserved: claim.quantity, remaining: -claim.quantity, version: 1 },
      set: { updatedAt: now },
    },
    eventOp(
      mkEvent(
        'CLAIM_REDIRECTED',
        actor,
        `${bundle.label} was redirected to ${shelter?.name ?? 'another shelter'}.`,
        { claimId: claim.claimId, bundleId: bundle.bundleId, needId: target.needId },
        now,
      ),
    ),
  ]
  await commit(ops, claimId, 'NEEDS_REVIEW', 'PICKED_UP', async (err) => {
    if (err.failedIndex !== 1) return null
    const fresh = await repo.getNeed(target.needId)
    return fresh?.isCancelled
      ? new DomainError('NEED_NOT_ACTIVE', undefined, { trace: transactionTrace(ops, 1) })
      : new DomainError('NEED_CAPACITY_EXCEEDED', undefined, { trace: transactionTrace(ops, 1) })
  })
  return {
    status: 200,
    trace: transactionTrace(ops),
    data: {
      claim: redirected,
      need: {
        ...target,
        reserved: target.reserved + claim.quantity,
        remaining: target.remaining - claim.quantity,
        version: target.version + 1,
      },
    },
  }
}

export async function returnClaim(actor: Actor, claimId: string): Promise<ClaimResult> {
  const claim = await loadClaim(actor, claimId, 'ownerOrCoordinator')
  if (claim.status !== 'NEEDS_REVIEW') throw explainState(claim, 'RETURNED')
  assertClaimTransition(claim.status, 'RETURNED')
  const bundle = await loadBundle(claim)
  const point = await repo.getPoint(bundle.pointId)

  const now = new Date().toISOString()
  const returned: Claim = {
    ...claim,
    status: 'RETURNED',
    updatedAt: now,
    version: claim.version + 1,
  }
  const { claimId: _dropped, ...bundleBase } = bundle
  const back: Bundle = {
    ...bundleBase,
    status: 'AVAILABLE',
    version: bundle.version + 1,
    updatedAt: now,
  }
  const ops: TxOp[] = [
    {
      kind: 'put',
      label: 'claim -> RETURNED',
      item: claimItem(returned),
      when: [
        { attr: 'status', op: 'eq', value: 'NEEDS_REVIEW' },
        { attr: 'version', op: 'eq', value: claim.version },
      ],
    },
    {
      kind: 'put',
      label: `bundle ${bundle.label} -> AVAILABLE`,
      item: bundleItem(back),
      when: [
        { attr: 'status', op: 'eq', value: 'IN_TRANSIT' },
        { attr: 'claimId', op: 'eq', value: claim.claimId },
      ],
    },
    eventOp(
      mkEvent(
        'CLAIM_RETURNED',
        actor,
        `${bundle.label} was returned to ${point?.name ?? 'its collection point'} and is available again.`,
        { claimId: claim.claimId, bundleId: bundle.bundleId },
        now,
      ),
    ),
  ]
  await commit(ops, claimId, 'NEEDS_REVIEW', 'RETURNED')
  return { status: 200, trace: transactionTrace(ops), data: { claim: returned, bundle: back } }
}

// --- shared -----------------------------------------------------------------------------------

export function eventOp(event: ActivityEvent): TxOp {
  return {
    kind: 'put',
    label: 'activity event',
    item: eventItem(event),
    when: [{ attr: 'PK', op: 'notExists' }],
  }
}

/** An event written by the system (e.g. an auto-release) rather than a person. */
export function systemEvent(
  type: ActivityEvent['type'],
  summary: string,
  entityIds: Record<string, string>,
  at: string,
): ActivityEvent {
  return {
    eventId: randomUUID(),
    type,
    actorName: 'The Blanket Run',
    actorRole: 'SYSTEM',
    entityIds,
    summary,
    occurredAt: at,
  }
}
