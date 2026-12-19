// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { byPriorityThenAge, distanceKm, needStatus, roundKm } from './derive'

const n = (requested: number, fulfilled: number, reserved: number, isCancelled = false) => ({
  requested,
  fulfilled,
  reserved,
  isCancelled,
})

describe('needStatus', () => {
  it('is OPEN with nothing reserved or delivered', () =>
    expect(needStatus(n(10, 0, 0))).toBe('OPEN'))
  it('is IN_PROGRESS with something reserved', () =>
    expect(needStatus(n(10, 0, 3))).toBe('IN_PROGRESS'))
  it('is IN_PROGRESS with something delivered', () =>
    expect(needStatus(n(10, 4, 0))).toBe('IN_PROGRESS'))
  it('is FULFILLED once delivered covers the request', () =>
    expect(needStatus(n(10, 10, 0))).toBe('FULFILLED'))
  it('is CANCELLED whenever the flag is set', () => {
    expect(needStatus(n(10, 10, 0, true))).toBe('CANCELLED')
    expect(needStatus(n(10, 0, 0, true))).toBe('CANCELLED')
  })
  it('does not call a zero request fulfilled', () => expect(needStatus(n(0, 0, 0))).toBe('OPEN'))
})

describe('distanceKm', () => {
  const a = { lat: 28.6, lng: 77.2 }
  it('is zero for the same point', () => expect(distanceKm(a, a)).toBe(0))
  it('is symmetric', () => {
    const b = { lat: 28.65, lng: 77.23 }
    expect(distanceKm(a, b)).toBeCloseTo(distanceKm(b, a), 10)
  })
  it('is about 111 km per degree of latitude', () => {
    expect(distanceKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeGreaterThan(110)
    expect(distanceKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeLessThan(112)
  })
  it('rounds to one decimal for display', () => expect(roundKm(4.1234)).toBe(4.1))
})

describe('byPriorityThenAge', () => {
  it('sorts urgent first, then oldest first', () => {
    const items = [
      { id: 'normal-old', priority: 'NORMAL' as const, createdAt: '2026-12-19T08:00:00Z' },
      { id: 'urgent-new', priority: 'URGENT' as const, createdAt: '2026-12-19T10:00:00Z' },
      { id: 'urgent-old', priority: 'URGENT' as const, createdAt: '2026-12-19T09:00:00Z' },
      { id: 'high', priority: 'HIGH' as const, createdAt: '2026-12-19T07:00:00Z' },
    ]
    expect(items.sort(byPriorityThenAge).map((i) => i.id)).toEqual([
      'urgent-old',
      'urgent-new',
      'high',
      'normal-old',
    ])
  })
})
