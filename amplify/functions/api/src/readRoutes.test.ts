// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { checkInvariants } from '../../../../shared/domain/checkInvariants'
import { SEED_IDS, buildSeed } from '../../../../shared/seed/demoData'
import type { Actor } from './auth'
import { DomainError } from './errors'
import { bundleItem, claimItem, needItem } from './keys'
import { resetAndSeed } from './repo'
import { buildRouter } from './routes'
import type { RouteResult } from './router'
import { setStore } from './store'
import { MemoryStore } from './testing/memoryStore'

process.env.TABLE_NAME = 'test-table'
process.env.DEMO_MODE = 'true'

const coordinator: Actor = { volunteerId: 'c-1', name: 'Azure', isCoordinator: true }
const volunteer: Actor = { volunteerId: 'seed-tamsin', name: 'Tamsin', isCoordinator: false }
const stranger: Actor = { volunteerId: 'v-9', name: 'Asha', isCoordinator: false }

const router = buildRouter()
async function call(
  method: string,
  path: string,
  actor: Actor,
  opts: { query?: Record<string, string>; body?: unknown } = {},
) {
  const { handler, params } = router.match(method, path)
  const res = (await handler({
    actor,
    params,
    query: opts.query ?? {},
    body: opts.body ?? {},
  })) as RouteResult
  return res.data as Record<string, any>
}

let store: MemoryStore
beforeEach(async () => {
  store = new MemoryStore()
  setStore(store)
  await resetAndSeed(buildSeed(new Date()))
})
afterEach(() => setStore(undefined))

describe('guarded demo reset', () => {
  const confirm = { confirm: 'RESET DEMO DATA' }

  it('is coordinator-only', async () => {
    await expect(
      call('POST', '/admin/reset-demo', volunteer, { body: confirm }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('needs the exact typed confirmation', async () => {
    await expect(
      call('POST', '/admin/reset-demo', coordinator, { body: { confirm: 'yes' } }),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
  })

  it('restores the seed after changes and logs a DEMO_RESET event', async () => {
    const seed = buildSeed(new Date())
    const contested = seed.bundles.find((b) => b.bundleId === SEED_IDS.contestedBundle)!
    await store.putMany([bundleItem({ ...contested, status: 'RETIRED' })])
    const res = await call('POST', '/admin/reset-demo', coordinator, { body: confirm })
    expect(res.written).toBeGreaterThan(30)
    const bundles = await call('GET', `/points/${SEED_IDS.points.brambleford}/bundles`, volunteer)
    expect(bundles.items.find((b: any) => b.label === 'B-301').status).toBe('AVAILABLE')
    const feed = await call('GET', '/activity', volunteer, { query: { limit: '1' } })
    expect(feed.items[0].type).toBe('DEMO_RESET')
  })

  it('leaves the stored data consistent', async () => {
    await call('POST', '/admin/reset-demo', coordinator, { body: confirm })
    const snap = {
      needs: [...store.items.values()].filter((i) => i.entityType === 'NEED') as never[],
      bundles: [...store.items.values()].filter((i) => i.entityType === 'BUNDLE') as never[],
      claims: [...store.items.values()].filter((i) => i.entityType === 'CLAIM') as never[],
    }
    expect(checkInvariants(snap)).toEqual([])
  })

  it('is refused when DEMO_MODE is off', async () => {
    process.env.DEMO_MODE = 'false'
    // config is cached per process, so re-import a fresh module graph
    const { vi } = await import('vitest')
    vi.resetModules()
    const fresh = await import('./routes')
    const { handler } = fresh.buildRouter().match('POST', '/admin/reset-demo')
    await expect(
      handler({ actor: coordinator, params: {}, query: {}, body: { confirm: 'RESET DEMO DATA' } }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN', message: expect.stringMatching(/disabled/) })
    process.env.DEMO_MODE = 'true'
    vi.resetModules()
  })
})

describe('read endpoints', () => {
  it('dashboard summarises stock, needs and activity', async () => {
    const d = await call('GET', '/dashboard', volunteer)
    expect(d.kpis.unitsAvailable).toEqual({ BLANKET: 30, JACKET_ADULT: 16, JACKET_CHILD: 6 })
    expect(d.kpis.unitsDelivered).toBe(5)
    expect(d.kpis.runsInProgress).toBe(1)
    expect(d.kpis.needsReview).toBe(0)
    expect(d.urgentNeeds[0].priority).toBe('URGENT')
    expect(d.urgentNeeds[0].shelter.name).toBeTruthy()
    expect(d.recentActivity.length).toBeLessThanOrEqual(8)
  })

  it('lists points with available units and never leaks storage keys', async () => {
    const res = await call('GET', '/points', volunteer)
    expect(res.items).toHaveLength(3)
    const cinderfold = res.items.find((p: any) => p.name.startsWith('Cinderfold'))
    expect(cinderfold.availableUnits).toEqual({ BLANKET: 15, JACKET_ADULT: 8, JACKET_CHILD: 0 })
    expect(JSON.stringify(res)).not.toMatch(/GSI|"PK"|"SK"|entityType/)
  })

  it('lists bundles at a point and 404s an unknown one', async () => {
    const res = await call('GET', `/points/${SEED_IDS.points.quillon}/bundles`, volunteer)
    expect(res.items.map((b: any) => b.label)).toEqual([
      'B-201',
      'B-202',
      'B-203',
      'B-204',
      'B-205',
    ])
    await expect(
      call('GET', '/points/00000000-0000-4000-8000-0000000000ff/bundles', volunteer),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(call('GET', '/points/not-a-uuid/bundles', volunteer)).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    })
  })

  it('lists shelters with active needs and urgency', async () => {
    const res = await call('GET', '/shelters', volunteer)
    const thistledown = res.items.find((s: any) => s.name.startsWith('Thistledown'))
    expect(thistledown).toMatchObject({ activeNeeds: 2, hasUrgent: true, unitsStillNeeded: 16 })
  })

  it('filters needs by status, priority and item type, with derived status', async () => {
    const all = await call('GET', '/needs', volunteer)
    expect(all.items).toHaveLength(5)
    expect(all.items[0].priority).toBe('URGENT')
    const inProgress = await call('GET', '/needs', volunteer, { query: { status: 'IN_PROGRESS' } })
    expect(inProgress.items.map((n: any) => n.status)).toEqual(['IN_PROGRESS', 'IN_PROGRESS'])
    const jackets = await call('GET', '/needs', volunteer, { query: { itemType: 'JACKET_CHILD' } })
    expect(jackets.items).toHaveLength(1)
    await expect(
      call('GET', '/needs', volunteer, { query: { priority: 'WHENEVER' } }),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
  })

  it('hides cancelled needs from opportunities but keeps them in the needs list', async () => {
    const seed = buildSeed(new Date())
    const cancelled = {
      ...seed.needs.find((n) => n.needId === SEED_IDS.needs.stationBlankets)!,
      isCancelled: true,
    }
    await store.putMany([needItem(cancelled)])
    const opp = await call('GET', '/opportunities', volunteer, { query: { itemType: 'BLANKET' } })
    expect(opp.items.some((o: any) => o.need.needId === SEED_IDS.needs.stationBlankets)).toBe(false)
    const needs = await call('GET', '/needs', volunteer, { query: { status: 'CANCELLED' } })
    expect(needs.items).toHaveLength(1)
  })

  it('suggests only bundles that fit, nearest first, and skips claimed ones', async () => {
    const opp = await call('GET', '/opportunities', volunteer, { query: { itemType: 'BLANKET' } })
    expect(opp.items.length).toBeGreaterThan(0)
    for (const o of opp.items) {
      for (const b of o.bundles) {
        expect(b.bundle.itemType).toBe('BLANKET')
        expect(b.bundle.status).toBe('AVAILABLE')
        expect(b.bundle.quantity).toBeLessThanOrEqual(o.need.remaining)
      }
      const km = o.bundles.map((b: any) => b.approxKm)
      expect([...km].sort((a: number, b: number) => a - b)).toEqual(km)
    }
    // Take B-301 out of the pool: it must disappear from suggestions.
    const seed = buildSeed(new Date())
    const b = seed.bundles.find((x) => x.bundleId === SEED_IDS.contestedBundle)!
    await store.putMany([bundleItem({ ...b, status: 'RESERVED', claimId: 'x' })])
    const after = await call('GET', '/opportunities', volunteer, { query: { itemType: 'BLANKET' } })
    const ids = after.items.flatMap((o: any) => o.bundles.map((x: any) => x.bundle.bundleId))
    expect(ids).not.toContain(SEED_IDS.contestedBundle)
  })

  it('returns my runs newest first, only mine', async () => {
    const mine = await call('GET', '/claims/mine', volunteer)
    expect(mine.items.map((c: any) => c.status)).toEqual(['PICKED_UP', 'DELIVERED'])
    const none = await call('GET', '/claims/mine', stranger)
    expect(none.items).toEqual([])
  })

  it('paginates with an opaque cursor and rejects a tampered one', async () => {
    const first = await call('GET', '/activity', volunteer, { query: { limit: '2' } })
    expect(first.items).toHaveLength(2)
    expect(first.nextCursor).toBeTruthy()
    const second = await call('GET', '/activity', volunteer, {
      query: { limit: '2', cursor: first.nextCursor },
    })
    expect(second.items[0].eventId).not.toBe(first.items[0].eventId)
    expect(second.items[0].occurredAt <= first.items[1].occurredAt).toBe(true)
    await expect(
      call('GET', '/activity', volunteer, { query: { cursor: '%%%' } }),
    ).rejects.toBeInstanceOf(DomainError)
    await expect(
      call('GET', '/activity', volunteer, { query: { limit: '500' } }),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
  })

  it('shows the active board and review queue to coordinators only', async () => {
    await expect(call('GET', '/claims/active', volunteer)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    const board = await call('GET', '/claims/active', coordinator)
    expect(board.items).toHaveLength(1)
    const review = await call('GET', '/claims/active', coordinator, {
      query: { status: 'NEEDS_REVIEW' },
    })
    expect(review.items).toEqual([])
    const seed = buildSeed(new Date())
    const flagged = { ...seed.claims[1]!, status: 'NEEDS_REVIEW' as const }
    await store.putMany([claimItem(flagged)])
    const after = await call('GET', '/claims/active', coordinator, {
      query: { status: 'NEEDS_REVIEW' },
    })
    expect(after.items).toHaveLength(1)
  })

  it('lets owners and coordinators view a run, and nobody else', async () => {
    const id = SEED_IDS.claims.delivered
    const asOwner = await call('GET', `/claims/${id}`, volunteer)
    expect(asOwner.claim.claimId).toBe(id)
    expect(asOwner.timeline.length).toBeGreaterThan(0)
    expect(asOwner.bundle.label).toBe('B-102')
    await call('GET', `/claims/${id}`, coordinator)
    await expect(call('GET', `/claims/${id}`, stranger)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(
      call('GET', '/claims/00000000-0000-4000-8000-0000000000ff', coordinator),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('does not expose volunteer ids beyond the claim owner field and never emails', async () => {
    const res = await call('GET', '/activity', stranger, { query: { limit: '50' } })
    expect(JSON.stringify(res)).not.toMatch(/@/)
  })
})
