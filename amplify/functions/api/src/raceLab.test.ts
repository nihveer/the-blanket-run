// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as config from './config'
import { checkInvariants } from '../../../../shared/domain/checkInvariants'
import type { Bundle, Claim, ShelterNeed } from '../../../../shared/domain/types'
import { SEED_IDS, buildSeed } from '../../../../shared/seed/demoData'
import type { Actor } from './auth'
import { DomainError } from './errors'
import { resetAndSeed } from './repo'
import { runRaceLab } from './raceLab'
import { setStore } from './store'
import { MemoryStore } from './testing/memoryStore'

process.env.TABLE_NAME = 'test-table'
process.env.DEMO_MODE = 'true'

const azure: Actor = { volunteerId: 'u-azure', name: 'Azure', isCoordinator: true }
const b301 = () => buildSeed(new Date()).bundles.find((b) => b.label === 'B-301')!.bundleId
let store: MemoryStore

beforeEach(async () => {
  store = new MemoryStore()
  setStore(store)
  await resetAndSeed(buildSeed(new Date()))
})
afterEach(() => setStore(undefined))

const rows = <T>(type: string) =>
  [...store.items.values()].filter((i) => i.entityType === type) as unknown as T[]

describe('race lab', () => {
  it('10 simultaneous claims: exactly one wins, nine are rejected, state is restored', async () => {
    const needBefore = rows<ShelterNeed>('NEED').find(
      (n) => n.needId === SEED_IDS.needs.stationBlankets,
    )!
    const res = await runRaceLab(azure, {
      bundleId: b301(),
      needId: SEED_IDS.needs.stationBlankets,
      attempts: 10,
    })
    const data = res.data as {
      results: { outcome: string; code: string }[]
      winnerReleased: boolean
    }
    expect(data.results.filter((r) => r.outcome === 'WON')).toHaveLength(1)
    const lost = data.results.filter((r) => r.outcome === 'REJECTED')
    expect(lost).toHaveLength(9)
    expect(new Set(lost.map((r) => r.code))).toEqual(new Set(['BUNDLE_NOT_AVAILABLE']))
    expect(data.winnerReleased).toBe(true)

    // Everything is back as it was, and the bookkeeping still balances.
    const bundle = rows<Bundle>('BUNDLE').find((b) => b.bundleId === b301())!
    expect(bundle.status).toBe('AVAILABLE')
    const needAfter = rows<ShelterNeed>('NEED').find(
      (n) => n.needId === SEED_IDS.needs.stationBlankets,
    )!
    expect(needAfter.reserved).toBe(needBefore.reserved)
    expect(needAfter.remaining).toBe(needBefore.remaining)
    expect(
      checkInvariants({
        needs: rows<ShelterNeed>('NEED'),
        bundles: rows<Bundle>('BUNDLE'),
        claims: rows<Claim>('CLAIM'),
      }),
    ).toEqual([])
    // The trace names the failed transaction item for the "Under the hood" panel.
    expect(res.trace?.some((t) => t.status === 'failed' && t.title.includes('bundle'))).toBe(true)
  })

  it('is refused when demo mode is off', async () => {
    const spy = vi
      .spyOn(config, 'getConfig')
      .mockReturnValue({ tableName: 't', allowedOrigins: [], demoMode: false })
    try {
      await expect(
        runRaceLab(azure, {
          bundleId: b301(),
          needId: SEED_IDS.needs.stationBlankets,
          attempts: 2,
        }),
      ).rejects.toBeInstanceOf(DomainError)
    } finally {
      spy.mockRestore()
    }
  })
})
