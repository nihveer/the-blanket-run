import { RESERVING_STATUSES } from './types'
import type { Bundle, Claim, ShelterNeed } from './types'

export interface Snapshot {
  needs: readonly ShelterNeed[]
  bundles: readonly Bundle[]
  claims: readonly Claim[]
}

/**
 * Verifies the accounting invariants from docs/data-model.md.
 * Returns human-readable violations; an empty array means the snapshot is consistent.
 * Used by unit tests, after seeding, and after every integration test.
 */
export function checkInvariants({ needs, bundles, claims }: Snapshot): string[] {
  const problems: string[] = []
  const bundleById = new Map(bundles.map((b) => [b.bundleId, b]))
  const claimById = new Map(claims.map((c) => [c.claimId, c]))

  for (const n of needs) {
    const tag = `need ${n.needId}`
    for (const k of ['requested', 'reserved', 'fulfilled', 'remaining'] as const) {
      if (!Number.isInteger(n[k]) || n[k] < 0) problems.push(`${tag}: ${k} must be an integer >= 0`)
    }
    if (n.remaining !== n.requested - n.fulfilled - n.reserved) {
      problems.push(`${tag}: remaining must equal requested - fulfilled - reserved`)
    }
    const attached = claims.filter((c) => c.needId === n.needId)
    const reserved = attached
      .filter((c) => RESERVING_STATUSES.includes(c.status))
      .reduce((sum, c) => sum + c.quantity, 0)
    const fulfilled = attached
      .filter((c) => c.status === 'DELIVERED')
      .reduce((sum, c) => sum + c.quantity, 0)
    if (reserved !== n.reserved)
      problems.push(`${tag}: reserved is ${n.reserved}, claims sum to ${reserved}`)
    if (fulfilled !== n.fulfilled)
      problems.push(`${tag}: fulfilled is ${n.fulfilled}, claims sum to ${fulfilled}`)
  }

  for (const b of bundles) {
    const tag = `bundle ${b.label}`
    const claim = b.claimId ? claimById.get(b.claimId) : undefined
    switch (b.status) {
      case 'AVAILABLE':
      case 'RETIRED':
        if (b.claimId) problems.push(`${tag}: ${b.status} bundle must not point at a claim`)
        break
      case 'RESERVED':
        if (claim?.status !== 'CLAIMED') problems.push(`${tag}: RESERVED needs a CLAIMED claim`)
        break
      case 'IN_TRANSIT':
        if (claim?.status !== 'PICKED_UP' && claim?.status !== 'NEEDS_REVIEW') {
          problems.push(`${tag}: IN_TRANSIT needs a PICKED_UP or NEEDS_REVIEW claim`)
        }
        break
      case 'DELIVERED':
        if (claim?.status !== 'DELIVERED')
          problems.push(`${tag}: DELIVERED needs a DELIVERED claim`)
        break
    }
    if (claim && claim.bundleId !== b.bundleId)
      problems.push(`${tag}: claim points at another bundle`)
  }

  for (const c of claims) {
    const tag = `claim ${c.claimId}`
    const b = bundleById.get(c.bundleId)
    if (!b) {
      problems.push(`${tag}: bundle ${c.bundleId} does not exist`)
      continue
    }
    if (c.quantity !== b.quantity) problems.push(`${tag}: quantity differs from its bundle`)
    const active = c.status === 'CLAIMED' || c.status === 'PICKED_UP' || c.status === 'NEEDS_REVIEW'
    if (active && b.claimId !== c.claimId)
      problems.push(`${tag}: active claim not referenced by its bundle`)
  }

  // At most one active claim per bundle.
  const activePerBundle = new Map<string, number>()
  for (const c of claims) {
    if (c.status === 'CLAIMED' || c.status === 'PICKED_UP' || c.status === 'NEEDS_REVIEW') {
      activePerBundle.set(c.bundleId, (activePerBundle.get(c.bundleId) ?? 0) + 1)
    }
  }
  for (const [bundleId, count] of activePerBundle) {
    if (count > 1) problems.push(`bundle ${bundleId}: ${count} active claims (max 1)`)
  }

  return problems
}
