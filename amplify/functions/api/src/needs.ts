import { randomUUID } from 'node:crypto'
import { needStatus } from '../../../../shared/domain/derive'
import { planNeedChange } from '../../../../shared/domain/needPlanner'
import type { NeedPlan, PlannerClaim } from '../../../../shared/domain/needPlanner'
import { ITEM_LABEL } from '../../../../shared/domain/types'
import type { Bundle, Claim, ShelterNeed } from '../../../../shared/domain/types'
import type { NeedCreate, NeedPatch } from '../../../../shared/schemas'
import type { Actor } from './auth'
import { requireCoordinator } from './auth'
import { mkEvent, transactionTrace } from './claims'
import type { ClaimResult } from './claims'
import { DomainError } from './errors'
import { bundleItem, claimItem, needItem } from './keys'
import { eventOp, systemEvent } from './lifecycle'
import * as repo from './repo'
import { getStore } from './store'
import { TransactionCancelled } from './tx'
import type { TxOp } from './tx'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function createNeed(actor: Actor, input: NeedCreate): Promise<ClaimResult> {
  requireCoordinator(actor)
  const shelter = await repo.getShelter(input.shelterId)
  if (!shelter) throw new DomainError('NOT_FOUND', 'That shelter does not exist.')
  const now = new Date().toISOString()
  const need: ShelterNeed = {
    needId: randomUUID(),
    shelterId: shelter.shelterId,
    itemType: input.itemType,
    priority: input.priority,
    requested: input.requested,
    reserved: 0,
    fulfilled: 0,
    remaining: input.requested,
    isCancelled: false,
    ...(input.note ? { note: input.note } : {}),
    version: 1,
    createdAt: now,
    updatedAt: now,
  }
  const ops: TxOp[] = [
    {
      kind: 'put',
      label: 'shelter need (new)',
      item: needItem(need),
      when: [{ attr: 'PK', op: 'notExists' }],
    },
    eventOp(
      mkEvent(
        'NEED_CREATED',
        actor,
        `${shelter.name} asked for ${need.requested} ${ITEM_LABEL[need.itemType]} (${need.priority.toLowerCase()}).`,
        { needId: need.needId },
        now,
      ),
    ),
  ]
  await getStore().transact(ops)
  return { status: 201, trace: transactionTrace(ops), data: { need: { ...need, status: 'OPEN' } } }
}

interface Attached {
  claim: Claim
  bundle: Bundle | undefined
}

/**
 * Strongly re-reads every run attached to the need. The index that lists them is eventually
 * consistent, so if the runs we can see do not add up to the stored `reserved`, we wait briefly
 * and look again instead of guessing.
 */
async function loadReservingRuns(need: ShelterNeed): Promise<Attached[]> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const listed = await repo.listClaimsOfNeed(need.needId)
    const fresh = await Promise.all(listed.map((c) => repo.getClaim(c.claimId)))
    const reserving = fresh.filter(
      (c): c is Claim =>
        !!c && c.needId === need.needId && (c.status === 'CLAIMED' || c.status === 'PICKED_UP'),
    )
    const sum = reserving.reduce((s, c) => s + c.quantity, 0)
    if (sum === need.reserved) {
      const bundles = await Promise.all(reserving.map((c) => repo.getBundle(c.bundleId)))
      return reserving.map((claim, i) => ({ claim, bundle: bundles[i] }))
    }
    await sleep(150 * (attempt + 1))
  }
  throw new DomainError(
    'VERSION_CONFLICT',
    'Runs for this need are changing right now. Please try again in a moment.',
  )
}

function planView(plan: NeedPlan, runs: Attached[]) {
  const byId = new Map(runs.map((r) => [r.claim.claimId, r]))
  const describe = (id: string) => {
    const r = byId.get(id)!
    return {
      claimId: id,
      bundleLabel: r.bundle?.label ?? '?',
      volunteerName: r.claim.volunteerName,
      quantity: r.claim.quantity,
      status: r.claim.status,
    }
  }
  return {
    before: plan.before,
    after: { ...plan.after, status: needStatus(plan.after) },
    autoReleased: plan.autoReleased.map(describe),
    flagged: plan.flagged.map(describe),
    detachedQuantity: plan.detachedQuantity,
    reviewReason: plan.reviewReason,
  }
}

/**
 * Edit or cancel a need: the "shelter changed its mind mid-route" case.
 * `dryRun` returns the plan for the coordinator's preview without writing anything.
 */
export async function patchNeed(
  actor: Actor,
  needId: string,
  input: NeedPatch,
): Promise<ClaimResult> {
  requireCoordinator(actor)
  const need = await repo.getNeed(needId)
  if (!need) throw new DomainError('NOT_FOUND', 'That shelter need does not exist.')
  if (need.version !== input.expectedVersion) {
    throw new DomainError('VERSION_CONFLICT', undefined, { currentVersion: need.version })
  }
  if (need.isCancelled) throw new DomainError('NEED_NOT_ACTIVE', 'This need is already cancelled.')

  const runs = await loadReservingRuns(need)
  const plannerClaims: PlannerClaim[] = runs.map(({ claim }) => ({
    claimId: claim.claimId,
    status: claim.status as PlannerClaim['status'],
    quantity: claim.quantity,
    createdAt: claim.createdAt,
  }))
  // Throws NEED_BELOW_DELIVERED (a RuleError the router maps to 409) when asked to go below delivered.
  const plan: NeedPlan = planNeedChange(need, plannerClaims, {
    requested: input.requested,
    cancel: input.cancel === true,
  })
  const view = planView(plan, runs)
  if (input.dryRun) return { status: 200, trace: [], data: { need, plan: view, dryRun: true } }

  const now = new Date().toISOString()
  const shelter = await repo.getShelter(need.shelterId)
  const updated: ShelterNeed = {
    ...need,
    ...plan.after,
    priority: input.priority ?? need.priority,
    version: need.version + 1,
    updatedAt: now,
  }
  const ops: TxOp[] = [
    {
      kind: 'put',
      label: input.cancel ? 'shelter need -> cancelled' : 'shelter need (edited)',
      item: needItem(updated),
      when: [{ attr: 'version', op: 'eq', value: need.version }],
    },
  ]
  const byId = new Map(runs.map((r) => [r.claim.claimId, r]))

  for (const id of plan.autoReleased) {
    const { claim, bundle } = byId.get(id)!
    if (!bundle) throw new DomainError('INTERNAL')
    const released: Claim = {
      ...claim,
      status: 'AUTO_RELEASED',
      reviewReason: plan.reviewReason ?? 'NEED_REDUCED',
      updatedAt: now,
      version: claim.version + 1,
    }
    const { claimId: _dropped, ...bundleBase } = bundle
    ops.push(
      {
        kind: 'put',
        label: `claim ${bundle.label} -> AUTO_RELEASED`,
        item: claimItem(released),
        when: [
          { attr: 'status', op: 'eq', value: 'CLAIMED' },
          { attr: 'version', op: 'eq', value: claim.version },
        ],
      },
      {
        kind: 'put',
        label: `bundle ${bundle.label} -> AVAILABLE`,
        item: bundleItem({
          ...bundleBase,
          status: 'AVAILABLE',
          version: bundle.version + 1,
          updatedAt: now,
        }),
        when: [
          { attr: 'status', op: 'eq', value: 'RESERVED' },
          { attr: 'claimId', op: 'eq', value: claim.claimId },
        ],
      },
      eventOp(
        systemEvent(
          'CLAIM_AUTO_RELEASED',
          `${claim.volunteerName}'s claim on ${bundle.label} was released because ${shelter?.name ?? 'the shelter'} ${input.cancel ? 'cancelled' : 'reduced'} its need. Nothing had been picked up.`,
          { claimId: claim.claimId, bundleId: bundle.bundleId, needId: need.needId },
          now,
        ),
      ),
    )
  }

  for (const id of plan.flagged) {
    const { claim, bundle } = byId.get(id)!
    const flagged: Claim = {
      ...claim,
      status: 'NEEDS_REVIEW',
      reviewReason: plan.reviewReason ?? 'NEED_REDUCED',
      originalNeedId: claim.originalNeedId ?? claim.needId,
      updatedAt: now,
      version: claim.version + 1,
    }
    ops.push(
      {
        kind: 'put',
        label: `claim ${bundle?.label ?? ''} -> NEEDS_REVIEW`,
        item: claimItem(flagged),
        when: [
          { attr: 'status', op: 'eq', value: 'PICKED_UP' },
          { attr: 'version', op: 'eq', value: claim.version },
        ],
      },
      eventOp(
        systemEvent(
          'CLAIM_FLAGGED',
          `${claim.volunteerName} is carrying ${bundle?.label ?? 'a bundle'} that ${shelter?.name ?? 'the shelter'} no longer needs. Suggested: redirect it or return it.`,
          { claimId: claim.claimId, needId: need.needId },
          now,
        ),
      ),
    )
  }

  const changes: string[] = []
  if (input.requested !== undefined && input.requested !== need.requested && !input.cancel) {
    changes.push(`${need.requested} -> ${updated.requested} ${ITEM_LABEL[need.itemType]}`)
  }
  if (input.priority && input.priority !== need.priority) {
    changes.push(`priority ${need.priority.toLowerCase()} -> ${input.priority.toLowerCase()}`)
  }
  ops.push(
    eventOp(
      mkEvent(
        input.cancel ? 'NEED_CANCELLED' : 'NEED_UPDATED',
        actor,
        input.cancel
          ? `${shelter?.name ?? 'A shelter'} cancelled its ${ITEM_LABEL[need.itemType]} need.`
          : `${shelter?.name ?? 'A shelter'} updated its need: ${changes.join(', ') || 'no change'}.`,
        { needId: need.needId },
        now,
      ),
    ),
  )

  try {
    await getStore().transact(ops)
  } catch (err) {
    if (!(err instanceof TransactionCancelled)) throw err
    // Someone claimed, picked up or edited in between: the preview is stale.
    throw new DomainError(
      'VERSION_CONFLICT',
      'This need changed while you were editing. Review the new numbers and try again.',
      { trace: transactionTrace(ops, err.failedIndex) },
    )
  }
  return {
    status: 200,
    trace: transactionTrace(ops),
    data: { need: { ...updated, status: needStatus(updated) }, plan: view },
  }
}
