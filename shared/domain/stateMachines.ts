import { RuleError } from '../errors'
import type { BundleStatus, ClaimStatus } from './types'

/**
 * Allowed claim transitions. Anything not listed is rejected with INVALID_TRANSITION.
 * Keep this table in sync with the one in docs/data-model.md.
 */
export const CLAIM_TRANSITIONS: Record<ClaimStatus, readonly ClaimStatus[]> = {
  CLAIMED: ['PICKED_UP', 'RELEASED', 'AUTO_RELEASED'],
  PICKED_UP: ['DELIVERED', 'NEEDS_REVIEW'],
  NEEDS_REVIEW: ['PICKED_UP', 'RETURNED'],
  DELIVERED: [],
  RELEASED: [],
  AUTO_RELEASED: [],
  RETURNED: [],
}

export const BUNDLE_TRANSITIONS: Record<BundleStatus, readonly BundleStatus[]> = {
  AVAILABLE: ['RESERVED', 'RETIRED'],
  RESERVED: ['AVAILABLE', 'IN_TRANSIT'],
  IN_TRANSIT: ['DELIVERED', 'AVAILABLE'],
  DELIVERED: [],
  RETIRED: [],
}

export const TERMINAL_CLAIM_STATUSES: readonly ClaimStatus[] = (
  Object.keys(CLAIM_TRANSITIONS) as ClaimStatus[]
).filter((s) => CLAIM_TRANSITIONS[s].length === 0)

export function canTransitionClaim(from: ClaimStatus, to: ClaimStatus): boolean {
  return CLAIM_TRANSITIONS[from].includes(to)
}

export function canTransitionBundle(from: BundleStatus, to: BundleStatus): boolean {
  return BUNDLE_TRANSITIONS[from].includes(to)
}

export function assertClaimTransition(from: ClaimStatus, to: ClaimStatus): void {
  if (!canTransitionClaim(from, to)) {
    throw new RuleError('INVALID_TRANSITION', undefined, { from, to })
  }
}

export function assertBundleTransition(from: BundleStatus, to: BundleStatus): void {
  if (!canTransitionBundle(from, to)) {
    throw new RuleError('INVALID_TRANSITION', undefined, { from, to })
  }
}
