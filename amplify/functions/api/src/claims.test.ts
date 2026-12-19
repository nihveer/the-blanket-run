// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { checkInvariants } from '../../../../shared/domain/checkInvariants'
import type { Bundle, Claim, ShelterNeed } from '../../../../shared/domain/types'
import { SEED_IDS, buildSeed } from '../../../../shared/seed/demoData'
import type { Actor } from './auth'
import { createClaim, releaseClaim } from './claims'
import { needItem } from './keys'
import { listAvailableBundles } from './repo'
import { resetAndSeed } from './repo'
import { buildRouter } from './routes'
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

const B = (label: string) => buildSeed(new Date()).bundles.find((b) => b.label === label)!.bundleId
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
const claim = (b: string, n2: string, who = asha) =>
  createClaim(who, { bundleId: b, needId: n2, idempotencyKey: key() })

describe('claiming a bundle', () => {
  it('reserves the bundle, the need quantity and records everything atomically', async () => {
    const res = await claim(B('B-301'), N.stationBlankets)
    expect(res.status).toBe(201)
    const c = res.data.claim as Claim
    expect(c).toMatchObject({ status: 'CLAIMED', volunteerName: 'Asha', quantity: 5 })
    expect(bundle(B('B-301'))).toMatchObject({ status: 'RESERVED', claimId: c.claimId, version: 2 })
    expect(need(N.stationBlankets)).toMatchObject({ reserved: 5, remaining: 10, version: 2 })
    expectConsistent()
    // It left the "available" index and entered the active-claims index.
    const available = await listAvailableBundles('BLANKET')
    expect(available.map((b) => b.label)).not.toContain('B-301')
    // Feed and trace are populated.
    expect(
      [...store.items.values()].some((i) => i.type === 'CLAIM_CREATED' && i.actorName === 'Asha'),
    ).toBe(true)
    expect(res.trace.filter((t) => t.kind === 'write')).toHaveLength(5)
    expect(res.trace.at(-1)?.title).toMatch(/committed/i)
  })

  it('gives exactly one winner when ten volunteers race for the same bundle', async () => {
    const racers = Array.from({ length: 10 }, (_, i) => actor(`u-${i}`, `Racer${i}`))
    const results = await Promise.allSettled(
      racers.map((r) => claim(B('B-301'), N.stationBlankets, r)),
    )
    const won = results.filter((r) => r.status === 'fulfilled')
    const lost = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[]
    expect(won).toHaveLength(1)
    expect(lost).toHaveLength(9)
    for (const l of lost)
      expect(l.reason).toMatchObject({ code: 'BUNDLE_NOT_AVAILABLE', status: 409 })
    expect(need(N.stationBlankets)).toMatchObject({ reserved: 5, remaining: 10 })
    expect(rows<Claim>('CLAIM').filter((c) => c.bundleId === B('B-301'))).toHaveLength(1)
    expectConsistent()
  })

  it('never over-allocates a need when two different bundles compete for its last units', async () => {
    const seed = buildSeed(new Date())
    const small = {
      ...seed.needs.find((x) => x.needId === N.stationBlankets)!,
      requested: 5,
      remaining: 5,
    }
    await store.putMany([needItem(small)])
    const results = await Promise.allSettled([
      claim(B('B-101'), N.stationBlankets, asha),
      claim(B('B-103'), N.stationBlankets, ravi),
    ])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const lost = results.find((r) => r.status === 'rejected') as PromiseRejectedResult
    expect(lost.reason).toMatchObject({ code: 'NEED_CAPACITY_EXCEEDED', status: 409 })
    expect(need(N.stationBlankets).remaining).toBe(0)
    expectConsistent()
  })

  it('rejects a bundle larger than what the need still wants', async () => {
    const seed = buildSeed(new Date())
    const tiny = {
      ...seed.needs.find((x) => x.needId === N.stationBlankets)!,
      requested: 3,
      remaining: 3,
    }
    await store.putMany([needItem(tiny)])
    await expect(claim(B('B-101'), N.stationBlankets)).rejects.toMatchObject({
      code: 'NEED_CAPACITY_EXCEEDED',
    })
    expect(bundle(B('B-101')).status).toBe('AVAILABLE')
  })

  it('rejects mismatched item types, unknown ids and cancelled needs', async () => {
    await expect(claim(B('B-301'), N.thistledownChildJackets)).rejects.toMatchObject({
      code: 'ITEM_TYPE_MISMATCH',
      status: 400,
    })
    await expect(
      claim('00000000-0000-4000-8000-0000000000ff', N.stationBlankets),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    const seed = buildSeed(new Date())
    const cancelled = {
      ...seed.needs.find((x) => x.needId === N.stationBlankets)!,
      isCancelled: true,
    }
    await store.putMany([needItem(cancelled)])
    await expect(claim(B('B-301'), N.stationBlankets)).rejects.toMatchObject({
      code: 'NEED_NOT_ACTIVE',
    })
    expect(bundle(B('B-301')).status).toBe('AVAILABLE')
  })

  it('refuses a bundle that is already in transit or delivered', async () => {
    await expect(claim(B('B-203'), N.thistledownChildJackets)).rejects.toMatchObject({
      code: 'BUNDLE_NOT_AVAILABLE',
    })
    await expect(claim(B('B-102'), N.kestrelBlankets)).rejects.toMatchObject({
      code: 'BUNDLE_NOT_AVAILABLE',
    })
  })

  it('records a rejected claim in the activity feed, and explains it in the trace', async () => {
    await claim(B('B-301'), N.stationBlankets, asha)
    const err = await claim(B('B-301'), N.stationBlankets, ravi).catch((e) => e)
    expect(err.details.trace.at(-1)).toMatchObject({ status: 'failed' })
    const rejection = [...store.items.values()].find((i) => i.type === 'CLAIM_REJECTED')
    expect(rejection?.summary).toMatch(/Ravi's claim on B-301 was rejected/)
  })
})

describe('idempotency', () => {
  it('returns the original claim for a retried request and reserves only once', async () => {
    const k = key()
    const input = { bundleId: B('B-301'), needId: N.stationBlankets, idempotencyKey: k }
    const first = await createClaim(asha, input)
    const again = await createClaim(asha, input)
    expect(first.status).toBe(201)
    expect(again.status).toBe(200)
    expect(again.data.idempotentReplay).toBe(true)
    expect((again.data.claim as Claim).claimId).toBe((first.data.claim as Claim).claimId)
    expect(need(N.stationBlankets).reserved).toBe(5)
    expect(rows<Claim>('CLAIM').filter((c) => c.bundleId === B('B-301'))).toHaveLength(1)
  })

  it('rejects a key reused for a different request', async () => {
    const k = key()
    await createClaim(asha, { bundleId: B('B-301'), needId: N.stationBlankets, idempotencyKey: k })
    await expect(
      createClaim(asha, { bundleId: B('B-101'), needId: N.stationBlankets, idempotencyKey: k }),
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED', status: 409 })
  })

  it('handles a double-click: two simultaneous identical requests make one claim', async () => {
    const input = { bundleId: B('B-301'), needId: N.stationBlankets, idempotencyKey: key() }
    const [a, b] = await Promise.all([createClaim(asha, input), createClaim(asha, input)])
    expect([a.status, b.status].sort()).toEqual([200, 201])
    expect((a.data.claim as Claim).claimId).toBe((b.data.claim as Claim).claimId)
    expect(rows<Claim>('CLAIM').filter((c) => c.bundleId === B('B-301'))).toHaveLength(1)
    expectConsistent()
  })

  it('scopes keys per volunteer', async () => {
    const k = key()
    await createClaim(asha, { bundleId: B('B-301'), needId: N.stationBlankets, idempotencyKey: k })
    // Ravi using the same string is a different key and must not replay Asha's claim.
    await expect(
      createClaim(ravi, { bundleId: B('B-301'), needId: N.stationBlankets, idempotencyKey: k }),
    ).rejects.toMatchObject({ code: 'BUNDLE_NOT_AVAILABLE' })
  })
})

describe('transaction conflicts', () => {
  it('retries when another transaction briefly holds the item', async () => {
    store.conflictNext = 2
    const res = await claim(B('B-301'), N.stationBlankets)
    expect(res.status).toBe(201)
    expect(store.transactCount).toBe(3)
    expectConsistent()
  })

  it('gives up with a friendly error after repeated conflicts and writes nothing', async () => {
    store.conflictNext = 10
    await expect(claim(B('B-301'), N.stationBlankets)).rejects.toMatchObject({
      code: 'VERSION_CONFLICT',
    })
    expect(bundle(B('B-301')).status).toBe('AVAILABLE')
    expectConsistent()
  })

  it('leaves no partial writes when one condition of the five fails', async () => {
    const before = JSON.stringify([...store.items.entries()])
    // Make the need reject at the transaction (not in the pre-check) by changing it mid-flight.
    store.beforeTransact = () => {
      const k = `NEED#${N.stationBlankets}`
      store.items.get(k)!.remaining = 0
    }
    await expect(claim(B('B-301'), N.stationBlankets)).rejects.toMatchObject({
      code: 'NEED_CAPACITY_EXCEEDED',
    })
    store.beforeTransact = undefined
    const after = [...store.items.entries()].filter(([k]) => !k.startsWith('ACT#'))
    const strip = (s: string) =>
      JSON.parse(s).filter(([k]: [string]) => !k.startsWith('ACT#') && !k.startsWith('NEED#'))
    expect(after.filter(([k]) => !k.startsWith('NEED#'))).toEqual(strip(before))
    expect(bundle(B('B-301')).status).toBe('AVAILABLE')
  })
})

describe('releasing a claim', () => {
  async function claimed(who = asha) {
    const res = await claim(B('B-301'), N.stationBlankets, who)
    return (res.data.claim as Claim).claimId
  }

  it('returns the bundle to the pool and the quantity to the need', async () => {
    const id = await claimed()
    const res = await releaseClaim(asha, id)
    expect((res.data.claim as Claim).status).toBe('RELEASED')
    expect(bundle(B('B-301'))).toMatchObject({ status: 'AVAILABLE' })
    expect(bundle(B('B-301')).claimId).toBeUndefined()
    expect(need(N.stationBlankets)).toMatchObject({ reserved: 0, remaining: 15 })
    expect((await listAvailableBundles('BLANKET')).map((b) => b.label)).toContain('B-301')
    expectConsistent()
  })

  it('lets someone else claim it straight afterwards', async () => {
    const id = await claimed(asha)
    await releaseClaim(asha, id)
    const res = await claim(B('B-301'), N.stationBlankets, ravi)
    expect((res.data.claim as Claim).volunteerName).toBe('Ravi')
    expectConsistent()
  })

  it('is allowed for the owner and a coordinator, not for anyone else', async () => {
    const id = await claimed(asha)
    await expect(releaseClaim(ravi, id)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await releaseClaim(azure, id)
    expectConsistent()
  })

  it('cannot be done twice or after pickup', async () => {
    const id = await claimed()
    await releaseClaim(asha, id)
    await expect(releaseClaim(asha, id)).rejects.toMatchObject({
      code: 'INVALID_TRANSITION',
      status: 409,
    })
    // Seed run already picked up by Tamsin: goods are in a car, so release is not allowed.
    await expect(
      releaseClaim(actor('seed-tamsin', 'Tamsin'), SEED_IDS.claims.inTransit),
    ).rejects.toMatchObject({ code: 'INVALID_TRANSITION' })
    await expect(releaseClaim(asha, '00000000-0000-4000-8000-0000000000ff')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('a double-clicked release succeeds once and fails cleanly once', async () => {
    const id = await claimed()
    const results = await Promise.allSettled([releaseClaim(asha, id), releaseClaim(asha, id)])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const lost = results.find((r) => r.status === 'rejected') as PromiseRejectedResult
    expect(['INVALID_TRANSITION', 'VERSION_CONFLICT']).toContain(lost.reason.code)
    expect(need(N.stationBlankets).reserved).toBe(0)
    expectConsistent()
  })
})

describe('HTTP layer', () => {
  const router = buildRouter()
  const post = async (path: string, who: Actor, body: unknown) => {
    const { handler, params } = router.match('POST', path)
    return handler({ actor: who, params, query: {}, body })
  }

  it('validates the body and ignores identity fields', async () => {
    await expect(post('/claims', asha, { bundleId: 'x' })).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    })
    await expect(
      post('/claims', asha, {
        bundleId: B('B-301'),
        needId: N.stationBlankets,
        idempotencyKey: key(),
        volunteerId: 'someone-else',
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
  })

  it('claims and releases through the router with status and trace', async () => {
    const created = await post('/claims', asha, {
      bundleId: B('B-301'),
      needId: N.stationBlankets,
      idempotencyKey: key(),
    })
    expect(created).toMatchObject({ status: 201 })
    expect((created as any).trace.length).toBeGreaterThan(5)
    const id = ((created as any).data.claim as Claim).claimId
    const released = await post(`/claims/${id}/release`, asha, {})
    expect(released).toMatchObject({ status: 200 })
  })
})

/** Small seeded PRNG so the stress run is reproducible. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('stress: random claims and releases keep every invariant', () => {
  it('holds after hundreds of interleaved operations', async () => {
    const rnd = mulberry32(5)
    const people = ['a', 'b', 'c', 'd'].map((x) => actor(`u-${x}`, x.toUpperCase()))
    const seed = buildSeed(new Date())
    const pairs = seed.bundles
      .filter((b) => b.status === 'AVAILABLE')
      .flatMap((b) =>
        seed.needs.filter((nd) => nd.itemType === b.itemType).map((nd) => [b, nd] as const),
      )
    const live: { id: string; who: Actor }[] = []

    for (let round = 0; round < 60; round++) {
      const batch = Array.from({ length: 4 }, () => {
        const who = people[Math.floor(rnd() * people.length)]!
        if (live.length > 0 && rnd() < 0.3) {
          const at = Math.floor(rnd() * live.length)
          const [target] = live.splice(at, 1)
          return releaseClaim(target!.who, target!.id).catch(() => undefined)
        }
        const [b, nd] = pairs[Math.floor(rnd() * pairs.length)]!
        return createClaim(who, { bundleId: b.bundleId, needId: nd.needId, idempotencyKey: key() })
          .then((r) => void live.push({ id: (r.data.claim as Claim).claimId, who }))
          .catch(() => undefined)
      })
      await Promise.all(batch)
      expect(checkInvariants(snapshot())).toEqual([])
    }
    for (const nd of rows<ShelterNeed>('NEED')) {
      expect(nd.remaining).toBeGreaterThanOrEqual(0)
    }
  })
})
