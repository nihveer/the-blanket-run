// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { checkInvariants } from '../../../../shared/domain/checkInvariants'
import type { Bundle, Claim, ShelterNeed } from '../../../../shared/domain/types'
import { SEED_IDS, buildSeed } from '../../../../shared/seed/demoData'
import type { Actor } from './auth'
import { createBundle, retireBundle } from './bundles'
import { createClaim } from './claims'
import { deliverClaim, pickupClaim, redirectClaim, redirectOptions, returnClaim } from './lifecycle'
import { createNeed, patchNeed } from './needs'
import { listAvailableBundles, resetAndSeed } from './repo'
import { setStore } from './store'
import { MemoryStore } from './testing/memoryStore'

process.env.TABLE_NAME = 'test-table'

const actor = (id: string, name: string, isCoordinator = false): Actor => ({
  volunteerId: id,
  name,
  isCoordinator,
})
const asha = actor('u-asha', 'Asha')
const ravi = actor('u-ravi', 'Ravi')
const azure = actor('u-azure', 'Azure', true)

const seed = buildSeed(new Date())
const B = (label: string) => seed.bundles.find((b) => b.label === label)!.bundleId
const N = SEED_IDS.needs
let store: MemoryStore
let n = 0
const key = () => `key-${String(++n).padStart(8, '0')}`

beforeEach(async () => {
  store = new MemoryStore()
  setStore(store)
  await resetAndSeed(buildSeed(new Date()))
})
afterEach(() => setStore(undefined))

const rows = <T>(type: string) =>
  [...store.items.values()].filter((i) => i.entityType === type) as unknown as T[]
const snapshot = () => ({
  needs: rows<ShelterNeed>('NEED'),
  bundles: rows<Bundle>('BUNDLE'),
  claims: rows<Claim>('CLAIM'),
})
const expectConsistent = () => expect(checkInvariants(snapshot())).toEqual([])
const need = (id: string) => rows<ShelterNeed>('NEED').find((x) => x.needId === id)!
const bundle = (id: string) => rows<Bundle>('BUNDLE').find((x) => x.bundleId === id)!
const claimRow = (id: string) => rows<Claim>('CLAIM').find((x) => x.claimId === id)!
const events = (type: string) => [...store.items.values()].filter((i) => i.type === type)

async function claimed(label: string, needId: string, who = asha): Promise<Claim> {
  const res = await createClaim(who, { bundleId: B(label), needId, idempotencyKey: key() })
  return res.data.claim as Claim
}
const code = (p: Promise<unknown>) =>
  p.then(
    () => 'OK',
    (e: { code?: string }) => e.code,
  )

describe('core loop: claim -> pickup -> deliver', () => {
  it('moves claim, bundle and need together and counts delivery exactly once', async () => {
    const c = await claimed('B-301', N.stationBlankets)
    const picked = await pickupClaim(asha, c.claimId)
    expect(picked.status).toBe(200)
    expect(claimRow(c.claimId)).toMatchObject({ status: 'PICKED_UP' })
    expect(claimRow(c.claimId).pickedUpAt).toBeDefined()
    expect(bundle(B('B-301')).status).toBe('IN_TRANSIT')
    expectConsistent()

    const done = await deliverClaim(asha, c.claimId)
    expect(done.data.alreadyProcessed).toBe(false)
    expect(claimRow(c.claimId).status).toBe('DELIVERED')
    expect(bundle(B('B-301')).status).toBe('DELIVERED')
    expect(need(N.stationBlankets)).toMatchObject({ reserved: 0, fulfilled: 5, remaining: 10 })
    expect(events('CLAIM_PICKED_UP').filter((e) => e.actorName === 'Asha')).toHaveLength(1)
    expect(events('CLAIM_DELIVERED').filter((e) => e.actorName === 'Asha')).toHaveLength(1)
    expectConsistent()
  })

  it('treats a second "Delivered" tap as already processed (scenario E)', async () => {
    const c = await claimed('B-301', N.stationBlankets)
    await pickupClaim(asha, c.claimId)
    const [a, b] = await Promise.all([deliverClaim(asha, c.claimId), deliverClaim(asha, c.claimId)])
    expect([a.status, b.status]).toEqual([200, 200])
    expect([a.data.alreadyProcessed, b.data.alreadyProcessed].sort()).toEqual([false, true])
    const again = await deliverClaim(asha, c.claimId)
    expect(again.data.alreadyProcessed).toBe(true)
    expect(need(N.stationBlankets).fulfilled).toBe(5)
    expectConsistent()
  })

  it('only lets the claiming volunteer pick up or deliver', async () => {
    const c = await claimed('B-301', N.stationBlankets)
    expect(await code(pickupClaim(ravi, c.claimId))).toBe('FORBIDDEN')
    expect(await code(deliverClaim(asha, c.claimId))).toBe('INVALID_TRANSITION')
    await pickupClaim(asha, c.claimId)
    expect(await code(pickupClaim(asha, c.claimId))).toBe('INVALID_TRANSITION')
    expectConsistent()
  })

  it('refuses to release a run once it is picked up', async () => {
    const c = await claimed('B-301', N.stationBlankets)
    await pickupClaim(asha, c.claimId)
    const { releaseClaim } = await import('./claims')
    expect(await code(releaseClaim(asha, c.claimId))).toBe('INVALID_TRANSITION')
  })
})

describe('shelter changes its need mid-route', () => {
  it('previews without writing (dry run)', async () => {
    await claimed('B-301', N.stationBlankets)
    const before = JSON.stringify(snapshot())
    const res = await patchNeed(azure, N.stationBlankets, {
      expectedVersion: 2,
      requested: 5,
      dryRun: true,
    })
    expect(res.data.dryRun).toBe(true)
    expect(JSON.stringify(snapshot())).toBe(before)
  })

  it('increase leaves every run alone', async () => {
    const c = await claimed('B-301', N.stationBlankets)
    const res = await patchNeed(azure, N.stationBlankets, {
      expectedVersion: need(N.stationBlankets).version,
      requested: 25,
    })
    expect(res.data.need).toMatchObject({ requested: 25, reserved: 5, remaining: 20 })
    expect(claimRow(c.claimId).status).toBe('CLAIMED')
    expectConsistent()
  })

  it('reduction auto-releases only CLAIMED runs, newest first (scenario G)', async () => {
    const older = await claimed('B-101', N.stationBlankets, asha)
    await new Promise((r) => setTimeout(r, 5)) // distinct timestamps
    const newer = await claimed('B-103', N.stationBlankets, ravi)
    const res = await patchNeed(azure, N.stationBlankets, {
      expectedVersion: need(N.stationBlankets).version,
      requested: 5,
    })
    expect(claimRow(newer.claimId)).toMatchObject({ status: 'AUTO_RELEASED' })
    expect(claimRow(older.claimId).status).toBe('CLAIMED')
    expect(bundle(B('B-103'))).toMatchObject({ status: 'AVAILABLE' })
    expect(bundle(B('B-103')).claimId).toBeUndefined()
    expect(need(N.stationBlankets)).toMatchObject({ requested: 5, reserved: 5, remaining: 0 })
    expect((res.data.plan as { autoReleased: unknown[] }).autoReleased).toHaveLength(1)
    expect(events('CLAIM_AUTO_RELEASED')).toHaveLength(1)
    const available = await listAvailableBundles('BLANKET')
    expect(available.map((b) => b.label)).toContain('B-103')
    // Ravi's later pickup tells him exactly why.
    await expect(pickupClaim(ravi, newer.claimId)).rejects.toMatchObject({
      code: 'INVALID_TRANSITION',
      message: expect.stringMatching(/released because the shelter reduced/),
    })
    expectConsistent()
  })

  it('reduction flags PICKED_UP runs for review, never silently undoes them (scenario H)', async () => {
    const c = await claimed('B-301', N.stationBlankets)
    await pickupClaim(asha, c.claimId)
    await patchNeed(azure, N.stationBlankets, {
      expectedVersion: need(N.stationBlankets).version,
      requested: 0,
    })
    expect(claimRow(c.claimId)).toMatchObject({
      status: 'NEEDS_REVIEW',
      reviewReason: 'NEED_REDUCED',
    })
    expect(bundle(B('B-301')).status).toBe('IN_TRANSIT')
    expect(need(N.stationBlankets)).toMatchObject({ reserved: 0, remaining: 0 })
    expect(events('CLAIM_FLAGGED')).toHaveLength(1)
    expect(await code(deliverClaim(asha, c.claimId))).toBe('INVALID_TRANSITION')
    expectConsistent()
  })

  it('cancel releases CLAIMED, flags PICKED_UP, and closes the need (scenario I)', async () => {
    const a = await claimed('B-301', N.stationBlankets, asha)
    const r = await claimed('B-101', N.stationBlankets, ravi)
    await pickupClaim(asha, a.claimId)
    await patchNeed(azure, N.stationBlankets, {
      expectedVersion: need(N.stationBlankets).version,
      cancel: true,
    })
    expect(claimRow(r.claimId).status).toBe('AUTO_RELEASED')
    expect(claimRow(a.claimId)).toMatchObject({
      status: 'NEEDS_REVIEW',
      reviewReason: 'NEED_CANCELLED',
    })
    expect(need(N.stationBlankets)).toMatchObject({ isCancelled: true, reserved: 0, remaining: 0 })
    expect(
      await code(
        createClaim(ravi, {
          bundleId: B('B-103'),
          needId: N.stationBlankets,
          idempotencyKey: key(),
        }),
      ),
    ).toBe('NEED_NOT_ACTIVE')
    expectConsistent()
  })

  it('never goes below what was already delivered', async () => {
    expect(
      await code(
        patchNeed(azure, N.kestrelBlankets, {
          expectedVersion: need(N.kestrelBlankets).version,
          requested: 3,
        }),
      ),
    ).toBe('NEED_BELOW_DELIVERED')
  })

  it('rejects a stale edit (version conflict)', async () => {
    await claimed('B-301', N.stationBlankets) // bumps the need to version 2
    expect(
      await code(patchNeed(azure, N.stationBlankets, { expectedVersion: 1, requested: 3 })),
    ).toBe('VERSION_CONFLICT')
  })

  it('rejects a commit when a claim slips in after the preview', async () => {
    await claimed('B-301', N.stationBlankets)
    // Another write bumps the need between the preview read and the commit.
    store.beforeTransact = () => {
      store.beforeTransact = undefined
      store.items.get(`NEED#${N.stationBlankets}`)!.version = 99
    }
    expect(
      await code(
        patchNeed(azure, N.stationBlankets, {
          expectedVersion: need(N.stationBlankets).version,
          requested: 5,
        }),
      ),
    ).toBe('VERSION_CONFLICT')
    expectConsistent()
  })

  it('is coordinator only', async () => {
    expect(
      await code(patchNeed(asha, N.stationBlankets, { expectedVersion: 1, requested: 3 })),
    ).toBe('FORBIDDEN')
  })
})

describe('redirect or return a flagged run', () => {
  async function flagged(): Promise<Claim> {
    const c = await claimed('B-301', N.stationBlankets)
    await pickupClaim(asha, c.claimId)
    await patchNeed(azure, N.stationBlankets, {
      expectedVersion: need(N.stationBlankets).version,
      cancel: true,
    })
    return claimRow(c.claimId)
  }

  it('suggests compatible needs with room, most urgent first', async () => {
    const c = await flagged()
    const res = await redirectOptions(asha, c.claimId)
    const items = res.data.items as { needId: string; priority: string }[]
    expect(items.map((i) => i.needId)).toEqual([N.kestrelBlankets, N.thistledownBlankets])
  })

  it('redirect moves the run to the new shelter and reserves there (scenario J)', async () => {
    const c = await flagged()
    await redirectClaim(asha, c.claimId, N.thistledownBlankets)
    expect(claimRow(c.claimId)).toMatchObject({
      status: 'PICKED_UP',
      needId: N.thistledownBlankets,
      originalNeedId: N.stationBlankets,
    })
    expect(claimRow(c.claimId).reviewReason).toBeUndefined()
    expect(need(N.thistledownBlankets)).toMatchObject({ reserved: 5, remaining: 5 })
    await deliverClaim(asha, c.claimId)
    expect(need(N.thistledownBlankets).fulfilled).toBe(5)
    expectConsistent()
  })

  it('redirect to a need without room is rejected and changes nothing', async () => {
    const c = await flagged()
    await patchNeed(azure, N.thistledownBlankets, {
      expectedVersion: need(N.thistledownBlankets).version,
      requested: 3,
    })
    expect(await code(redirectClaim(asha, c.claimId, N.thistledownBlankets))).toBe(
      'NEED_CAPACITY_EXCEEDED',
    )
    expect(await code(redirectClaim(asha, c.claimId, N.kestrelAdultJackets))).toBe(
      'ITEM_TYPE_MISMATCH',
    )
    expect(claimRow(c.claimId).status).toBe('NEEDS_REVIEW')
    expectConsistent()
  })

  it('return puts the bundle back on the shelf (scenario K)', async () => {
    const c = await flagged()
    await returnClaim(azure, c.claimId) // coordinators may resolve it too
    expect(claimRow(c.claimId).status).toBe('RETURNED')
    expect(bundle(B('B-301'))).toMatchObject({ status: 'AVAILABLE' })
    expect(bundle(B('B-301')).claimId).toBeUndefined()
    expect(await code(returnClaim(asha, c.claimId))).toBe('INVALID_TRANSITION')
    expectConsistent()
  })

  it('other volunteers cannot redirect or return someone else’s run', async () => {
    const c = await flagged()
    expect(await code(returnClaim(ravi, c.claimId))).toBe('FORBIDDEN')
  })
})

describe('needs and bundles', () => {
  it('creates a need that volunteers can claim against', async () => {
    const res = await createNeed(azure, {
      shelterId: SEED_IDS.shelters.station,
      itemType: 'JACKET_ADULT',
      priority: 'URGENT',
      requested: 8,
    })
    expect(res.status).toBe(201)
    const id = (res.data.need as ShelterNeed).needId
    await claimed('B-105', id)
    expect(need(id)).toMatchObject({ reserved: 4, remaining: 4 })
    expect(
      await code(
        createNeed(asha, {
          shelterId: SEED_IDS.shelters.station,
          itemType: 'BLANKET',
          priority: 'NORMAL',
          requested: 1,
        }),
      ),
    ).toBe('FORBIDDEN')
    expectConsistent()
  })

  it('creates bundles with unique labels even when two arrive at once', async () => {
    const input = { pointId: SEED_IDS.points.cinderfold, itemType: 'BLANKET' as const, quantity: 5 }
    const [a, b] = await Promise.all([createBundle(azure, input), createBundle(azure, input)])
    const la = (a.data.bundle as Bundle).label
    const lb = (b.data.bundle as Bundle).label
    expect(la).not.toBe(lb)
    const available = await listAvailableBundles('BLANKET')
    expect(available.map((x) => x.label)).toEqual(expect.arrayContaining([la, lb]))
  })

  it('retires only available bundles', async () => {
    const c = await claimed('B-301', N.stationBlankets)
    expect(await code(retireBundle(azure, B('B-301'), 2))).toBe('INVALID_TRANSITION')
    await retireBundle(azure, B('B-101'), 1)
    expect(bundle(B('B-101')).status).toBe('RETIRED')
    expect((await listAvailableBundles('BLANKET')).map((x) => x.label)).not.toContain('B-101')
    expect(await code(retireBundle(azure, B('B-103'), 9))).toBe('VERSION_CONFLICT')
    void c
    expectConsistent()
  })
})

describe('stress: random mix of every operation keeps the books balanced', () => {
  it('holds every invariant after 300 random operations', async () => {
    const people = [asha, ravi, actor('u-meena', 'Meena'), actor('u-kabir', 'Kabir')]
    let seedN = 7
    const rnd = (k: number) => {
      seedN = (seedN * 1103515245 + 12345) % 2 ** 31
      return seedN % k
    }
    for (let i = 0; i < 300; i++) {
      const who = people[rnd(people.length)]!
      const claims = rows<Claim>('CLAIM')
      const needs = rows<ShelterNeed>('NEED').filter((x) => !x.isCancelled)
      const op = rnd(8)
      const safe = (p: Promise<unknown>) => p.catch(() => undefined)
      if (op <= 1) {
        const free = rows<Bundle>('BUNDLE').filter((b) => b.status === 'AVAILABLE')
        if (!free.length || !needs.length) continue
        const b = free[rnd(free.length)]!
        const nd = needs.filter((x) => x.itemType === b.itemType)
        if (!nd.length) continue
        await safe(
          createClaim(who, {
            bundleId: b.bundleId,
            needId: nd[rnd(nd.length)]!.needId,
            idempotencyKey: key(),
          }),
        )
      } else if (op === 2 || op === 3) {
        const c = claims[rnd(claims.length || 1)]
        if (c)
          await safe(
            (op === 2 ? pickupClaim : deliverClaim)(
              { ...who, volunteerId: c.volunteerId },
              c.claimId,
            ),
          )
      } else if (op === 4 && needs.length) {
        const nd = needs[rnd(needs.length)]!
        await safe(patchNeed(azure, nd.needId, { expectedVersion: nd.version, requested: rnd(20) }))
      } else if (op === 5) {
        const c = claims.filter((x) => x.status === 'NEEDS_REVIEW')[0]
        if (c)
          await safe(
            rnd(2)
              ? returnClaim(azure, c.claimId)
              : redirectClaim(azure, c.claimId, needs[rnd(needs.length || 1)]?.needId ?? ''),
          )
      } else if (op === 6) {
        const c = claims.filter((x) => x.status === 'CLAIMED')[0]
        const { releaseClaim } = await import('./claims')
        if (c) await safe(releaseClaim({ ...who, volunteerId: c.volunteerId }, c.claimId))
      } else {
        await safe(
          createBundle(azure, {
            pointId: SEED_IDS.points.brambleford,
            itemType: 'BLANKET',
            quantity: 5,
          }),
        )
      }
      expect(checkInvariants(snapshot())).toEqual([])
    }
  })
})
