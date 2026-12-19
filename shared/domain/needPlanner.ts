import { RuleError } from '../errors'
import type { ReviewReason } from './types'

export interface PlannerNeed {
  requested: number
  reserved: number
  fulfilled: number
  remaining: number
  isCancelled: boolean
}

/** An attached claim that currently reserves quantity on the need. */
export interface PlannerClaim {
  claimId: string
  status: 'CLAIMED' | 'PICKED_UP'
  quantity: number
  createdAt: string
}

export interface NeedChange {
  requested?: number
  cancel?: boolean
}

export interface NeedNumbers {
  requested: number
  reserved: number
  fulfilled: number
  remaining: number
  isCancelled: boolean
}

export interface NeedPlan {
  before: NeedNumbers
  after: NeedNumbers
  /** CLAIMED runs (nothing physically moved yet): released automatically. */
  autoReleased: string[]
  /** PICKED_UP runs (goods in hand): flagged NEEDS_REVIEW, never silently undone. */
  flagged: string[]
  detachedQuantity: number
  reviewReason: ReviewReason | null
}

/**
 * Pure planner for editing or cancelling a shelter need (the "hard part").
 *
 * Policy:
 *  - Never drop below what is already delivered (NEED_BELOW_DELIVERED).
 *  - If the new target still covers delivered + reserved, no claim is touched.
 *  - Otherwise detach just enough claims to cover the excess: CLAIMED first (newest first),
 *    then PICKED_UP (newest first), so as few in-transit volunteers as possible are disturbed.
 *  - Bundles are indivisible, so we may detach slightly more than the excess; the surplus
 *    simply becomes open `remaining` for other volunteers.
 *  - `remaining` is recomputed and can never be negative.
 */
export function planNeedChange(
  need: PlannerNeed,
  claims: readonly PlannerClaim[],
  change: NeedChange,
): NeedPlan {
  if (need.isCancelled) throw new RuleError('NEED_NOT_ACTIVE')

  const cancel = change.cancel === true
  const target = cancel ? need.fulfilled : (change.requested ?? need.requested)
  if (!Number.isInteger(target) || target < 0) {
    throw new RuleError('VALIDATION_FAILED', 'The quantity must be a whole number, zero or more.')
  }
  if (!cancel && target < need.fulfilled) {
    throw new RuleError(
      'NEED_BELOW_DELIVERED',
      `${need.fulfilled} already delivered; the minimum is ${need.fulfilled}.`,
      { minimum: need.fulfilled },
    )
  }

  const before: NeedNumbers = {
    requested: need.requested,
    reserved: need.reserved,
    fulfilled: need.fulfilled,
    remaining: need.remaining,
    isCancelled: need.isCancelled,
  }

  const excess = need.fulfilled + need.reserved - target
  const autoReleased: string[] = []
  const flagged: string[] = []
  let detached = 0

  if (excess > 0) {
    const newestFirst = (a: PlannerClaim, b: PlannerClaim) => b.createdAt.localeCompare(a.createdAt)
    const ordered = [
      ...claims.filter((c) => c.status === 'CLAIMED').sort(newestFirst),
      ...claims.filter((c) => c.status === 'PICKED_UP').sort(newestFirst),
    ]
    for (const c of ordered) {
      if (detached >= excess) break
      detached += c.quantity
      if (c.status === 'CLAIMED') autoReleased.push(c.claimId)
      else flagged.push(c.claimId)
    }
    if (detached < excess) {
      // The attached claims do not add up to `reserved`: stored data is inconsistent.
      throw new RuleError('INTERNAL', 'Reserved quantity does not match the active runs.')
    }
  }

  const reserved = need.reserved - detached
  const after: NeedNumbers = {
    requested: target,
    reserved,
    fulfilled: need.fulfilled,
    remaining: target - need.fulfilled - reserved,
    isCancelled: cancel,
  }

  return {
    before,
    after,
    autoReleased,
    flagged,
    detachedQuantity: detached,
    reviewReason: detached === 0 ? null : cancel ? 'NEED_CANCELLED' : 'NEED_REDUCED',
  }
}
