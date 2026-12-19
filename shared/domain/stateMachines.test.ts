// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { RuleError } from '../errors'
import {
  assertBundleTransition,
  assertClaimTransition,
  BUNDLE_TRANSITIONS,
  canTransitionBundle,
  canTransitionClaim,
  CLAIM_TRANSITIONS,
  TERMINAL_CLAIM_STATUSES,
} from './stateMachines'
import { BUNDLE_STATUSES, CLAIM_STATUSES } from './types'

const ALLOWED_CLAIM = new Set([
  'CLAIMED>PICKED_UP',
  'CLAIMED>RELEASED',
  'CLAIMED>AUTO_RELEASED',
  'PICKED_UP>DELIVERED',
  'PICKED_UP>NEEDS_REVIEW',
  'NEEDS_REVIEW>PICKED_UP',
  'NEEDS_REVIEW>RETURNED',
])

describe('claim state machine', () => {
  it('allows exactly the documented transitions and nothing else', () => {
    for (const from of CLAIM_STATUSES) {
      for (const to of CLAIM_STATUSES) {
        expect(canTransitionClaim(from, to), `${from} -> ${to}`).toBe(
          ALLOWED_CLAIM.has(`${from}>${to}`),
        )
      }
    }
  })

  it('rejects every disallowed transition with INVALID_TRANSITION (409)', () => {
    for (const from of CLAIM_STATUSES) {
      for (const to of CLAIM_STATUSES) {
        if (ALLOWED_CLAIM.has(`${from}>${to}`)) continue
        try {
          assertClaimTransition(from, to)
          throw new Error(`expected ${from} -> ${to} to throw`)
        } catch (e) {
          expect(e).toBeInstanceOf(RuleError)
          expect((e as RuleError).code).toBe('INVALID_TRANSITION')
          expect((e as RuleError).status).toBe(409)
        }
      }
    }
  })

  it('does not throw for allowed transitions', () => {
    expect(() => assertClaimTransition('CLAIMED', 'PICKED_UP')).not.toThrow()
    expect(() => assertClaimTransition('PICKED_UP', 'DELIVERED')).not.toThrow()
  })

  it('has the expected terminal states', () => {
    expect([...TERMINAL_CLAIM_STATUSES].sort()).toEqual(
      ['AUTO_RELEASED', 'DELIVERED', 'RELEASED', 'RETURNED'].sort(),
    )
  })

  it('cannot deliver before pickup, or pick up twice', () => {
    expect(canTransitionClaim('CLAIMED', 'DELIVERED')).toBe(false)
    expect(canTransitionClaim('PICKED_UP', 'PICKED_UP')).toBe(false)
    expect(canTransitionClaim('DELIVERED', 'DELIVERED')).toBe(false)
  })

  it('does not allow cancelling goods already picked up (only a review)', () => {
    expect(canTransitionClaim('PICKED_UP', 'RELEASED')).toBe(false)
    expect(canTransitionClaim('PICKED_UP', 'NEEDS_REVIEW')).toBe(true)
  })

  it('lists a row for every status', () => {
    expect(Object.keys(CLAIM_TRANSITIONS).sort()).toEqual([...CLAIM_STATUSES].sort())
  })
})

describe('bundle state machine', () => {
  const ALLOWED_BUNDLE = new Set([
    'AVAILABLE>RESERVED',
    'AVAILABLE>RETIRED',
    'RESERVED>AVAILABLE',
    'RESERVED>IN_TRANSIT',
    'IN_TRANSIT>DELIVERED',
    'IN_TRANSIT>AVAILABLE',
  ])

  it('allows exactly the documented transitions', () => {
    for (const from of BUNDLE_STATUSES) {
      for (const to of BUNDLE_STATUSES) {
        expect(canTransitionBundle(from, to), `${from} -> ${to}`).toBe(
          ALLOWED_BUNDLE.has(`${from}>${to}`),
        )
      }
    }
  })

  it('throws INVALID_TRANSITION when retiring a reserved bundle', () => {
    expect(() => assertBundleTransition('RESERVED', 'RETIRED')).toThrowError(RuleError)
  })

  it('treats DELIVERED and RETIRED as terminal', () => {
    expect(BUNDLE_TRANSITIONS.DELIVERED).toEqual([])
    expect(BUNDLE_TRANSITIONS.RETIRED).toEqual([])
  })
})
