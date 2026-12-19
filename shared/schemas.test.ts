// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { DEFAULT_MESSAGE, ERROR_STATUS, RuleError } from './errors'
import {
  bundleCreateSchema,
  claimCreateSchema,
  needCreateSchema,
  needPatchSchema,
  pageQuerySchema,
  raceLabSchema,
  redirectSchema,
  resetDemoSchema,
} from './schemas'

const uuid = '00000000-0000-4000-8000-000000000001'

describe('claimCreateSchema', () => {
  const ok = { bundleId: uuid, needId: uuid, idempotencyKey: 'abcdefgh-1234' }
  it('accepts a valid claim', () => expect(claimCreateSchema.safeParse(ok).success).toBe(true))
  it('rejects a bad id', () =>
    expect(claimCreateSchema.safeParse({ ...ok, bundleId: 'nope' }).success).toBe(false))
  it('rejects a short idempotency key', () =>
    expect(claimCreateSchema.safeParse({ ...ok, idempotencyKey: 'abc' }).success).toBe(false))
  it('rejects unknown keys instead of ignoring them', () =>
    expect(claimCreateSchema.safeParse({ ...ok, volunteerId: 'someone-else' }).success).toBe(false))
  it('rejects a missing field', () =>
    expect(claimCreateSchema.safeParse({ bundleId: uuid }).success).toBe(false))
})

describe('needCreateSchema', () => {
  const ok = { shelterId: uuid, itemType: 'BLANKET', priority: 'URGENT', requested: 10 }
  it('accepts a valid need', () => expect(needCreateSchema.safeParse(ok).success).toBe(true))
  it('rejects zero, negative, fractional, NaN and huge quantities', () => {
    for (const requested of [0, -3, 2.5, Number.NaN, 501]) {
      expect(needCreateSchema.safeParse({ ...ok, requested }).success, String(requested)).toBe(
        false,
      )
    }
  })
  it('rejects unknown enum values', () => {
    expect(needCreateSchema.safeParse({ ...ok, itemType: 'SOCKS' }).success).toBe(false)
    expect(needCreateSchema.safeParse({ ...ok, priority: 'WHENEVER' }).success).toBe(false)
  })
  it('limits note length and rejects markup', () => {
    expect(needCreateSchema.safeParse({ ...ok, note: 'x'.repeat(141) }).success).toBe(false)
    expect(needCreateSchema.safeParse({ ...ok, note: '<script>alert(1)</script>' }).success).toBe(
      false,
    )
    expect(needCreateSchema.safeParse({ ...ok, note: 'Needed before the cold wave' }).success).toBe(
      true,
    )
  })
})

describe('needPatchSchema', () => {
  it('accepts a quantity change, a priority change, or a cancel', () => {
    expect(needPatchSchema.safeParse({ expectedVersion: 2, requested: 5 }).success).toBe(true)
    expect(needPatchSchema.safeParse({ expectedVersion: 2, priority: 'HIGH' }).success).toBe(true)
    expect(
      needPatchSchema.safeParse({ expectedVersion: 2, cancel: true, dryRun: true }).success,
    ).toBe(true)
  })
  it('requires a version and at least one change', () => {
    expect(needPatchSchema.safeParse({ requested: 5 }).success).toBe(false)
    expect(needPatchSchema.safeParse({ expectedVersion: 2 }).success).toBe(false)
    expect(needPatchSchema.safeParse({ expectedVersion: 2, cancel: false }).success).toBe(false)
  })
  it('allows requesting zero (shrink everything) but not negatives or fractions', () => {
    expect(needPatchSchema.safeParse({ expectedVersion: 1, requested: 0 }).success).toBe(true)
    expect(needPatchSchema.safeParse({ expectedVersion: 1, requested: -1 }).success).toBe(false)
    expect(needPatchSchema.safeParse({ expectedVersion: 1, requested: 1.5 }).success).toBe(false)
  })
})

describe('bundle, redirect, reset and race-lab schemas', () => {
  it('bundle quantity is 1-20 whole units', () => {
    const base = { pointId: uuid, itemType: 'BLANKET' }
    expect(bundleCreateSchema.safeParse({ ...base, quantity: 5 }).success).toBe(true)
    for (const quantity of [0, 21, 2.2]) {
      expect(bundleCreateSchema.safeParse({ ...base, quantity }).success).toBe(false)
    }
  })
  it('redirect needs a target id', () => {
    expect(redirectSchema.safeParse({ targetNeedId: uuid }).success).toBe(true)
    expect(redirectSchema.safeParse({}).success).toBe(false)
  })
  it('reset requires the exact typed confirmation', () => {
    expect(resetDemoSchema.safeParse({ confirm: 'RESET DEMO DATA' }).success).toBe(true)
    expect(resetDemoSchema.safeParse({ confirm: 'reset demo data' }).success).toBe(false)
    expect(resetDemoSchema.safeParse({}).success).toBe(false)
  })
  it('race lab is capped at 2-10 attempts', () => {
    const base = { bundleId: uuid, needId: uuid }
    expect(raceLabSchema.safeParse({ ...base, attempts: 10 }).success).toBe(true)
    expect(raceLabSchema.safeParse({ ...base, attempts: 1 }).success).toBe(false)
    expect(raceLabSchema.safeParse({ ...base, attempts: 11 }).success).toBe(false)
  })
})

describe('pageQuerySchema', () => {
  it('defaults the limit and coerces strings from the query string', () => {
    expect(pageQuerySchema.parse({}).limit).toBe(25)
    expect(pageQuerySchema.parse({ limit: '10' }).limit).toBe(10)
  })
  it('bounds the limit', () => {
    expect(pageQuerySchema.safeParse({ limit: '0' }).success).toBe(false)
    expect(pageQuerySchema.safeParse({ limit: '51' }).success).toBe(false)
    expect(pageQuerySchema.safeParse({ limit: 'abc' }).success).toBe(false)
  })
})

describe('error codes', () => {
  it('maps conflicts to 409 and validation to 400', () => {
    expect(ERROR_STATUS.BUNDLE_NOT_AVAILABLE).toBe(409)
    expect(ERROR_STATUS.VERSION_CONFLICT).toBe(409)
    expect(ERROR_STATUS.VALIDATION_FAILED).toBe(400)
    expect(ERROR_STATUS.FORBIDDEN).toBe(403)
    expect(ERROR_STATUS.INTERNAL).toBe(500)
  })
  it('has friendly default wording for every code', () => {
    for (const code of Object.keys(ERROR_STATUS) as (keyof typeof ERROR_STATUS)[]) {
      expect(DEFAULT_MESSAGE[code].length).toBeGreaterThan(10)
    }
    expect(new RuleError('BUNDLE_NOT_AVAILABLE').message).toMatch(
      /just claimed by another volunteer/,
    )
  })
})
