// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SEED_IDS, buildSeed } from '../../../../shared/seed/demoData'
import type { Actor } from './auth'
import { resetAndSeed } from './repo'
import { buildRouter } from './routes'
import { setStore } from './store'
import { MemoryStore } from './testing/memoryStore'

process.env.TABLE_NAME = 'test-table'
process.env.DEMO_MODE = 'true'

const volunteer: Actor = { volunteerId: 'u-asha', name: 'Asha', isCoordinator: false }
const id = SEED_IDS.needs.stationBlankets

beforeEach(async () => {
  setStore(new MemoryStore())
  await resetAndSeed(buildSeed(new Date()))
})
afterEach(() => setStore(undefined))

describe('coordinator-only routes refuse a volunteer token', () => {
  const cases: [string, string, unknown][] = [
    ['POST', '/admin/race-lab', { bundleId: id, needId: id, attempts: 2 }],
    ['POST', '/admin/reset-demo', { confirm: 'RESET DEMO DATA' }],
    ['POST', '/needs', {}],
    ['PATCH', `/needs/${id}`, {}],
    ['POST', '/bundles', {}],
    ['POST', `/bundles/${id}/retire`, { expectedVersion: 1 }],
    ['GET', '/claims/active', {}],
  ]
  it.each(cases)('%s %s -> 403 FORBIDDEN', async (method, path, body) => {
    const { handler, params } = buildRouter().match(method, path)
    await expect(handler({ actor: volunteer, params, query: {}, body })).rejects.toMatchObject({
      code: 'FORBIDDEN',
      status: 403,
    })
  })
})
