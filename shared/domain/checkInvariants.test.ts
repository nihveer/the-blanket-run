// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { buildSeed, SEED_IDS } from '../seed/demoData'
import { checkInvariants } from './checkInvariants'
import type { Snapshot } from './checkInvariants'
import type { Claim } from './types'

const clone = (s: Snapshot): Snapshot => structuredClone(s) as Snapshot
const seed = () => buildSeed(new Date('2026-12-19T12:00:00.000Z'))

describe('seed data', () => {
  it('passes every accounting invariant', () => {
    expect(checkInvariants(seed())).toEqual([])
  })

  it('passes at any point in time (timestamps are relative)', () => {
    expect(checkInvariants(buildSeed(new Date('2030-01-01T00:00:00.000Z')))).toEqual([])
  })

  it('has the shape the demo story needs', () => {
    const s = seed()
    expect(s.points).toHaveLength(3)
    expect(s.shelters).toHaveLength(3)
    expect(s.needs).toHaveLength(5)
    const contested = s.bundles.find((b) => b.bundleId === SEED_IDS.contestedBundle)!
    expect(contested).toMatchObject({
      label: 'B-301',
      itemType: 'BLANKET',
      quantity: 5,
      status: 'AVAILABLE',
    })
    expect(s.needs.some((n) => n.priority === 'URGENT')).toBe(true)
    expect(s.needs.some((n) => n.priority === 'NORMAL')).toBe(true)
    expect(s.claims.map((c) => c.status).sort()).toEqual(['DELIVERED', 'PICKED_UP'])
  })

  it('has unique, valid ids', () => {
    const s = seed()
    const ids = [
      ...s.points.map((p) => p.pointId),
      ...s.shelters.map((x) => x.shelterId),
      ...s.bundles.map((b) => b.bundleId),
      ...s.needs.map((n) => n.needId),
      ...s.claims.map((c) => c.claimId),
      ...s.events.map((e) => e.eventId),
    ]
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('contains no personal data beyond fictional first names', () => {
    // Strip ids first: zero-padded uuids would otherwise look like long digit runs.
    const text = JSON.stringify(seed()).replace(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g,
      '',
    )
    expect(text).not.toMatch(/@|\+91|\d{10}/)
    expect(seed().points.every((p) => p.areaLabel.includes('fictional'))).toBe(true)
  })

  it('has 52 units available for claiming', () => {
    const units = seed()
      .bundles.filter((b) => b.status === 'AVAILABLE')
      .reduce((sum, b) => sum + b.quantity, 0)
    expect(units).toBe(52)
  })
})

describe('checkInvariants detects violations', () => {
  it('a wrong remaining counter', () => {
    const s = clone(seed())
    s.needs[0]!.remaining += 1
    expect(checkInvariants(s).join('\n')).toMatch(/remaining must equal/)
  })

  it('reserved that the claims do not back up', () => {
    const s = clone(seed())
    s.needs[2]!.reserved = 0
    s.needs[2]!.remaining += 3
    expect(checkInvariants(s).join('\n')).toMatch(/reserved is 0, claims sum to 3/)
  })

  it('fulfilled that the claims do not back up', () => {
    const s = clone(seed())
    s.needs[0]!.fulfilled = 9
    s.needs[0]!.remaining = s.needs[0]!.requested - 9
    expect(checkInvariants(s).join('\n')).toMatch(/fulfilled is 9/)
  })

  it('a negative or fractional quantity', () => {
    const s = clone(seed())
    s.needs[1]!.requested = -1
    s.needs[3]!.requested = 2.5
    expect(checkInvariants(s).filter((p) => /integer >= 0/.test(p)).length).toBeGreaterThanOrEqual(
      2,
    )
  })

  it('a RESERVED bundle with no claim', () => {
    const s = clone(seed())
    s.bundles[0]!.status = 'RESERVED'
    expect(checkInvariants(s).join('\n')).toMatch(/RESERVED needs a CLAIMED claim/)
  })

  it('an AVAILABLE bundle that still points at a claim', () => {
    const s = clone(seed())
    s.bundles[0]!.claimId = SEED_IDS.claims.inTransit
    expect(checkInvariants(s).join('\n')).toMatch(/must not point at a claim/)
  })

  it('two active claims on one bundle (a double claim)', () => {
    const s = clone(seed())
    const twin = { ...s.claims[1]!, claimId: 'twin-claim' }
    ;(s.claims as Claim[]).push(twin)
    expect(checkInvariants(s).join('\n')).toMatch(/2 active claims/)
  })

  it('a claim whose bundle is missing', () => {
    const s = clone(seed())
    s.claims[0]!.bundleId = 'ghost'
    expect(checkInvariants(s).join('\n')).toMatch(/does not exist/)
  })

  it('a delivered bundle without a delivered claim', () => {
    const s = clone(seed())
    s.claims[0]!.status = 'RELEASED'
    expect(checkInvariants(s).join('\n')).toMatch(/DELIVERED needs a DELIVERED claim/)
  })

  it('does not count a NEEDS_REVIEW claim as reserved', () => {
    const s = clone(seed())
    s.claims[1]!.status = 'NEEDS_REVIEW'
    // The need still says reserved 3, but the claim is detached, so the checker must complain.
    expect(checkInvariants(s).join('\n')).toMatch(/reserved is 3, claims sum to 0/)
  })
})
