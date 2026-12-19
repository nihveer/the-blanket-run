// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { compileConditions, compileUpdate, condsHold, describeCond } from './tx'

describe('compileConditions (what DynamoDB actually receives)', () => {
  it('builds an AND of named, valued comparisons', () => {
    const c = compileConditions([
      { attr: 'status', op: 'eq', value: 'AVAILABLE' },
      { attr: 'remaining', op: 'gte', value: 5 },
      { attr: 'PK', op: 'notExists' },
    ])
    expect(c.expression).toBe('#c0 = :c0 AND #c1 >= :c1 AND attribute_not_exists(#c2)')
    expect(c.names).toEqual({ '#c0': 'status', '#c1': 'remaining', '#c2': 'PK' })
    expect(c.values).toEqual({ ':c0': 'AVAILABLE', ':c1': 5 })
  })

  it('aliases every attribute so reserved words like "status" are safe', () => {
    expect(compileConditions([{ attr: 'status', op: 'eq', value: 'x' }]).expression).not.toMatch(
      /\bstatus\b/,
    )
  })

  it('returns no expression for no conditions', () => {
    expect(compileConditions([]).expression).toBeUndefined()
  })
})

describe('compileUpdate', () => {
  it('uses ADD for atomic counters, so concurrent writers never overwrite each other', () => {
    const u = compileUpdate({ reserved: 5, remaining: -5, version: 1 }, { updatedAt: 'now' })
    expect(u.expression).toBe('SET #s0 = :s0 ADD #a0 :a0, #a1 :a1, #a2 :a2')
    expect(u.names).toMatchObject({ '#a0': 'reserved', '#a1': 'remaining', '#s0': 'updatedAt' })
    expect(u.values).toMatchObject({ ':a0': 5, ':a1': -5, ':a2': 1, ':s0': 'now' })
  })

  it('omits empty clauses', () => {
    expect(compileUpdate({ n: 1 }).expression).toBe('ADD #a0 :a0')
    expect(compileUpdate({}, { x: 1 }).expression).toBe('SET #s0 = :s0')
  })
})

describe('condsHold and describeCond', () => {
  it('evaluates like DynamoDB', () => {
    const item = { status: 'AVAILABLE', remaining: 5 }
    expect(condsHold(item, [{ attr: 'status', op: 'eq', value: 'AVAILABLE' }])).toBe(true)
    expect(condsHold(item, [{ attr: 'remaining', op: 'gte', value: 6 }])).toBe(false)
    expect(condsHold(item, [{ attr: 'remaining', op: 'gte', value: 5 }])).toBe(true)
    expect(condsHold(undefined, [{ attr: 'PK', op: 'notExists' }])).toBe(true)
    expect(condsHold(item, [{ attr: 'status', op: 'notExists' }])).toBe(false)
    expect(condsHold(undefined, [{ attr: 'status', op: 'eq', value: 'x' }])).toBe(false)
  })

  it('renders readable text for the trace panel', () => {
    expect(describeCond({ attr: 'status', op: 'eq', value: 'AVAILABLE' })).toBe(
      'status = "AVAILABLE"',
    )
    expect(describeCond({ attr: 'remaining', op: 'gte', value: 5 })).toBe('remaining >= 5')
    expect(describeCond({ attr: 'PK', op: 'notExists' })).toBe('attribute_not_exists(PK)')
  })
})
