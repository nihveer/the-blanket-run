// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { RuleError } from '../errors'
import { planNeedChange } from './needPlanner'
import type { PlannerClaim, PlannerNeed } from './needPlanner'

const need = (requested: number, fulfilled: number, reserved: number): PlannerNeed => ({
  requested,
  fulfilled,
  reserved,
  remaining: requested - fulfilled - reserved,
  isCancelled: false,
})
const claim = (
  claimId: string,
  status: PlannerClaim['status'],
  quantity: number,
  minute: number,
): PlannerClaim => ({
  claimId,
  status,
  quantity,
  createdAt: `2026-12-19T10:${String(minute).padStart(2, '0')}:00.000Z`,
})

describe('planNeedChange: cases A/B (no claim is disturbed)', () => {
  it('D: increasing a need only grows remaining', () => {
    const plan = planNeedChange(need(10, 0, 3), [claim('c1', 'CLAIMED', 3, 1)], { requested: 15 })
    expect(plan.autoReleased).toEqual([])
    expect(plan.flagged).toEqual([])
    expect(plan.after).toMatchObject({ requested: 15, reserved: 3, remaining: 12 })
    expect(plan.reviewReason).toBeNull()
  })

  it('E: decreasing but still covering delivered + reserved leaves claims alone', () => {
    const plan = planNeedChange(need(10, 2, 5), [claim('c1', 'CLAIMED', 5, 1)], { requested: 8 })
    expect(plan.detachedQuantity).toBe(0)
    expect(plan.after).toMatchObject({ requested: 8, reserved: 5, fulfilled: 2, remaining: 1 })
  })

  it('decreasing to exactly delivered + reserved leaves remaining at zero', () => {
    const plan = planNeedChange(need(10, 2, 5), [claim('c1', 'CLAIMED', 5, 1)], { requested: 7 })
    expect(plan.after.remaining).toBe(0)
    expect(plan.autoReleased).toEqual([])
  })
})

describe('planNeedChange: case F (reduced below delivered + reserved)', () => {
  it('auto-releases the newest CLAIMED run first', () => {
    const claims = [claim('old', 'CLAIMED', 5, 1), claim('new', 'CLAIMED', 5, 9)]
    const plan = planNeedChange(need(10, 0, 10), claims, { requested: 5 })
    expect(plan.autoReleased).toEqual(['new'])
    expect(plan.flagged).toEqual([])
    expect(plan.after).toMatchObject({ requested: 5, reserved: 5, remaining: 0 })
    expect(plan.reviewReason).toBe('NEED_REDUCED')
  })

  it('prefers releasing CLAIMED over disturbing a volunteer already on the road', () => {
    const claims = [claim('onroad', 'PICKED_UP', 5, 9), claim('waiting', 'CLAIMED', 5, 1)]
    const plan = planNeedChange(need(10, 0, 10), claims, { requested: 5 })
    expect(plan.autoReleased).toEqual(['waiting'])
    expect(plan.flagged).toEqual([])
  })

  it('flags PICKED_UP runs instead of silently undoing them', () => {
    const claims = [claim('onroad', 'PICKED_UP', 5, 3)]
    const plan = planNeedChange(need(5, 0, 5), claims, { requested: 2 })
    expect(plan.autoReleased).toEqual([])
    expect(plan.flagged).toEqual(['onroad'])
    expect(plan.after.reserved).toBe(0)
  })

  it('handles a mix: releases CLAIMED, then flags PICKED_UP when still short', () => {
    const claims = [claim('onroad', 'PICKED_UP', 5, 3), claim('waiting', 'CLAIMED', 5, 6)]
    const plan = planNeedChange(need(10, 0, 10), claims, { requested: 0 })
    expect(plan.autoReleased).toEqual(['waiting'])
    expect(plan.flagged).toEqual(['onroad'])
    expect(plan.after).toMatchObject({ requested: 0, reserved: 0, remaining: 0 })
  })

  it('over-detaches when bundles are indivisible and returns the surplus as remaining', () => {
    const claims = [claim('a', 'CLAIMED', 5, 1), claim('b', 'CLAIMED', 5, 2)]
    const plan = planNeedChange(need(10, 0, 10), claims, { requested: 8 })
    expect(plan.autoReleased).toEqual(['b'])
    expect(plan.detachedQuantity).toBe(5)
    expect(plan.after).toMatchObject({ requested: 8, reserved: 5, remaining: 3 })
  })

  it('counts delivered quantity when deciding how much to detach', () => {
    const plan = planNeedChange(need(10, 5, 5), [claim('c', 'CLAIMED', 5, 1)], { requested: 7 })
    expect(plan.autoReleased).toEqual(['c'])
    expect(plan.after).toMatchObject({ requested: 7, fulfilled: 5, reserved: 0, remaining: 2 })
  })
})

describe('planNeedChange: case G (cancel) and guards', () => {
  it('cancel detaches every active run and keeps history', () => {
    const claims = [claim('a', 'CLAIMED', 5, 1), claim('b', 'PICKED_UP', 3, 2)]
    const plan = planNeedChange(need(13, 5, 8), claims, { cancel: true })
    expect(plan.autoReleased).toEqual(['a'])
    expect(plan.flagged).toEqual(['b'])
    expect(plan.after).toMatchObject({
      requested: 5,
      reserved: 0,
      fulfilled: 5,
      remaining: 0,
      isCancelled: true,
    })
    expect(plan.reviewReason).toBe('NEED_CANCELLED')
  })

  it('cancelling a need with no active runs just closes it', () => {
    const plan = planNeedChange(need(10, 0, 0), [], { cancel: true })
    expect(plan.after.isCancelled).toBe(true)
    expect(plan.reviewReason).toBeNull()
  })

  it('K: refuses to go below what is already delivered', () => {
    try {
      planNeedChange(need(10, 5, 0), [], { requested: 3 })
      throw new Error('expected a throw')
    } catch (e) {
      expect(e).toBeInstanceOf(RuleError)
      expect((e as RuleError).code).toBe('NEED_BELOW_DELIVERED')
      expect((e as RuleError).details).toEqual({ minimum: 5 })
      expect((e as RuleError).message).toMatch(/5 already delivered/)
    }
  })

  it('rejects edits to a need that is already cancelled', () => {
    const cancelled = { ...need(10, 0, 0), isCancelled: true }
    expect(() => planNeedChange(cancelled, [], { requested: 12 })).toThrowError(
      /cancelled|fulfilled/i,
    )
  })

  it('rejects fractional and negative quantities', () => {
    expect(() => planNeedChange(need(10, 0, 0), [], { requested: 2.5 })).toThrowError(RuleError)
    expect(() => planNeedChange(need(10, 0, 0), [], { requested: -1 })).toThrowError(RuleError)
  })

  it('reports corrupted data (reserved not backed by claims) instead of guessing', () => {
    try {
      planNeedChange(need(10, 0, 10), [claim('only', 'CLAIMED', 3, 1)], { requested: 2 })
      throw new Error('expected a throw')
    } catch (e) {
      expect((e as RuleError).code).toBe('INTERNAL')
    }
  })

  it('does not mutate its inputs', () => {
    const n = need(10, 0, 10)
    const claims = [claim('a', 'CLAIMED', 5, 1), claim('b', 'CLAIMED', 5, 2)]
    const snapshot = JSON.stringify({ n, claims })
    planNeedChange(n, claims, { requested: 3 })
    expect(JSON.stringify({ n, claims })).toBe(snapshot)
  })
})

/** Small seeded PRNG so the property test is reproducible. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('planNeedChange: invariants hold for random inputs', () => {
  it('never produces a negative remaining, never over-detaches, always prefers CLAIMED', () => {
    const rnd = mulberry32(20261219)
    const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1))

    for (let i = 0; i < 1000; i++) {
      const fulfilled = int(0, 10)
      const claims: PlannerClaim[] = Array.from({ length: int(0, 5) }, (_, k) =>
        claim(`c${k}`, rnd() < 0.5 ? 'CLAIMED' : 'PICKED_UP', int(1, 6), int(0, 59)),
      )
      const reserved = claims.reduce((s, c) => s + c.quantity, 0)
      const requested = fulfilled + reserved + int(0, 8)
      const n = need(requested, fulfilled, reserved)
      const cancel = rnd() < 0.2
      const target = int(0, 30)

      if (!cancel && target < fulfilled) {
        expect(() => planNeedChange(n, claims, { requested: target })).toThrowError(RuleError)
        continue
      }
      const plan = planNeedChange(n, claims, cancel ? { cancel: true } : { requested: target })
      const effectiveTarget = cancel ? fulfilled : target
      const excess = fulfilled + reserved - effectiveTarget
      const chosen = [...plan.autoReleased, ...plan.flagged]
      const byId = new Map(claims.map((c) => [c.claimId, c]))

      expect(plan.after.remaining).toBeGreaterThanOrEqual(0)
      expect(plan.after.reserved).toBe(reserved - plan.detachedQuantity)
      expect(plan.after.remaining).toBe(effectiveTarget - fulfilled - plan.after.reserved)
      expect(plan.detachedQuantity).toBe(chosen.reduce((s, id) => s + byId.get(id)!.quantity, 0))
      if (excess <= 0) expect(chosen).toEqual([])
      else {
        expect(plan.detachedQuantity).toBeGreaterThanOrEqual(excess)
        // Minimal: dropping the last chosen run would leave us short.
        const last = byId.get(chosen[chosen.length - 1]!)!
        expect(plan.detachedQuantity - last.quantity).toBeLessThan(excess)
      }
      // CLAIMED-first: a PICKED_UP run is only flagged once every CLAIMED run is released.
      if (plan.flagged.length > 0) {
        const claimedIds = claims.filter((c) => c.status === 'CLAIMED').map((c) => c.claimId)
        expect(claimedIds.every((id) => plan.autoReleased.includes(id))).toBe(true)
      }
      expect(plan.autoReleased.every((id) => byId.get(id)!.status === 'CLAIMED')).toBe(true)
      expect(plan.flagged.every((id) => byId.get(id)!.status === 'PICKED_UP')).toBe(true)
    }
  })
})
