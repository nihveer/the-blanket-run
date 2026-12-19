import { QueryCommand } from '@aws-sdk/lib-dynamodb'
import { getConfig } from './config'
import { getDb } from './db'
import { Router } from './router'

/** Only wiring-level routes exist in Phase 2. Business routes arrive in Phases 4-6. */
export function buildRouter(): Router {
  const router = new Router()

  router.add('GET', '/health', async () => {
    let tableReachable = false
    try {
      // A cheap, permitted read that proves the table and role are wired correctly.
      await getDb().send(
        new QueryCommand({
          TableName: getConfig().tableName,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: { ':pk': 'HEALTH#probe' },
          Limit: 1,
        }),
      )
      tableReachable = true
    } catch {
      tableReachable = false
    }
    return {
      data: { ok: true, region: process.env.AWS_REGION ?? 'unknown', tableReachable },
    }
  })

  router.add('GET', '/me', ({ actor }) => ({
    data: {
      volunteerId: actor.volunteerId,
      name: actor.name,
      isCoordinator: actor.isCoordinator,
    },
  }))

  return router
}
