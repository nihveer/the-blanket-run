import { z } from 'zod'
import {
  byPriorityThenAge,
  distanceKm,
  needStatus,
  roundKm,
} from '../../../../shared/domain/derive'
import { CLAIM_STATUSES, ITEM_TYPES } from '../../../../shared/domain/types'
import type { Bundle, ItemType, Shelter, ShelterNeed } from '../../../../shared/domain/types'
import { pageQuerySchema, resetDemoSchema } from '../../../../shared/schemas'
import { buildSeed } from '../../../../shared/seed/demoData'
import { requireCoordinator } from './auth'
import { getConfig } from './config'
import { DomainError } from './errors'
import * as repo from './repo'
import { eventItem } from './keys'
import { getStore } from './store'
import { Router } from './router'
import { validate } from './validate'

const idParam = z.uuid()
const itemTypeQuery = z.enum(ITEM_TYPES).optional()

/** Adds the derived status and the shelter's name/area so screens need one request, not three. */
function needView(n: ShelterNeed, shelters: Map<string, Shelter>) {
  const s = shelters.get(n.shelterId)
  return {
    ...n,
    status: needStatus(n),
    shelter: s ? { shelterId: s.shelterId, name: s.name, areaLabel: s.areaLabel } : undefined,
  }
}

function unitsByType(bundles: Bundle[]): Record<ItemType, number> {
  const out: Record<ItemType, number> = { BLANKET: 0, JACKET_ADULT: 0, JACKET_CHILD: 0 }
  for (const b of bundles) if (b.status === 'AVAILABLE') out[b.itemType] += b.quantity
  return out
}

export function addReadRoutes(router: Router): void {
  router.add('GET', '/dashboard', async () => {
    const [shelters, needs, available, activeClaims, feed] = await Promise.all([
      repo.listShelters(),
      repo.listActiveNeeds(),
      repo.listAvailableBundles(),
      repo.listActiveClaims(undefined, 50),
      repo.listFeed(8),
    ])
    const shelterMap = new Map(shelters.map((s) => [s.shelterId, s]))
    const open = needs.filter((n) => needStatus(n) !== 'FULFILLED')
    const urgent = open
      .filter((n) => n.remaining > 0)
      .sort(byPriorityThenAge)
      .slice(0, 5)
    return {
      data: {
        kpis: {
          unitsAvailable: unitsByType(available),
          unitsStillNeeded: open.reduce((s, n) => s + n.remaining, 0),
          unitsDelivered: needs.reduce((s, n) => s + n.fulfilled, 0),
          openNeeds: open.length,
          urgentNeeds: open.filter((n) => n.priority === 'URGENT' && n.remaining > 0).length,
          runsInProgress: activeClaims.items.filter((c) => c.status !== 'NEEDS_REVIEW').length,
          needsReview: activeClaims.items.filter((c) => c.status === 'NEEDS_REVIEW').length,
        },
        urgentNeeds: urgent.map((n) => needView(n, shelterMap)),
        recentActivity: feed.items,
      },
    }
  })

  router.add('GET', '/points', async () => {
    const points = await repo.listPoints()
    const withUnits = await Promise.all(
      points.map(async (p) => ({
        ...p,
        availableUnits: unitsByType(await repo.listBundlesAtPoint(p.pointId)),
      })),
    )
    return { data: { items: withUnits } }
  })

  router.add('GET', '/points/:id/bundles', async ({ params }) => {
    const id = validate(idParam, params.id)
    const point = await repo.getPoint(id)
    if (!point) throw new DomainError('NOT_FOUND', 'That collection point does not exist.')
    return { data: { point, items: await repo.listBundlesAtPoint(id) } }
  })

  router.add('GET', '/shelters', async () => {
    const shelters = await repo.listShelters()
    const items = await Promise.all(
      shelters.map(async (s) => {
        const needs = (await repo.listNeedsOfShelter(s.shelterId)).filter((n) => !n.isCancelled)
        return {
          ...s,
          activeNeeds: needs.length,
          unitsStillNeeded: needs.reduce((sum, n) => sum + n.remaining, 0),
          hasUrgent: needs.some((n) => n.priority === 'URGENT' && n.remaining > 0),
        }
      }),
    )
    return { data: { items } }
  })

  router.add('GET', '/needs', async ({ query }) => {
    const filters = validate(
      z.object({
        status: z.enum(['OPEN', 'IN_PROGRESS', 'FULFILLED', 'CANCELLED']).optional(),
        priority: z.enum(['URGENT', 'HIGH', 'NORMAL']).optional(),
        itemType: itemTypeQuery,
        shelterId: idParam.optional(),
      }),
      query,
    )
    const shelters = await repo.listShelters()
    const shelterMap = new Map(shelters.map((s) => [s.shelterId, s]))
    const targets = filters.shelterId
      ? shelters.filter((s) => s.shelterId === filters.shelterId)
      : shelters
    const all = (await Promise.all(targets.map((s) => repo.listNeedsOfShelter(s.shelterId)))).flat()
    const items = all
      .filter((n) => !filters.priority || n.priority === filters.priority)
      .filter((n) => !filters.itemType || n.itemType === filters.itemType)
      .filter((n) => !filters.status || needStatus(n) === filters.status)
      .sort(byPriorityThenAge)
      .map((n) => needView(n, shelterMap))
    return { data: { items } }
  })

  /** Ranked suggestions only. This is NOT a lock: the claim transaction decides. */
  router.add('GET', '/opportunities', async ({ query }) => {
    const { itemType } = validate(z.object({ itemType: itemTypeQuery }), query)
    const [needs, bundles, shelters, points] = await Promise.all([
      repo.listActiveNeeds(),
      repo.listAvailableBundles(itemType),
      repo.listShelters(),
      repo.listPoints(),
    ])
    const shelterMap = new Map(shelters.map((s) => [s.shelterId, s]))
    const pointMap = new Map(points.map((p) => [p.pointId, p]))
    const items = needs
      .filter((n) => n.remaining > 0 && (!itemType || n.itemType === itemType))
      .sort(byPriorityThenAge)
      .map((n) => {
        const shelter = shelterMap.get(n.shelterId)
        const fits = bundles
          .filter((b) => b.itemType === n.itemType && b.quantity <= n.remaining)
          .map((b) => {
            const p = pointMap.get(b.pointId)
            return {
              bundle: b,
              point: p ? { pointId: p.pointId, name: p.name, areaLabel: p.areaLabel } : undefined,
              approxKm: p && shelter ? roundKm(distanceKm(p, shelter)) : undefined,
            }
          })
          .sort((a, b) => (a.approxKm ?? 99) - (b.approxKm ?? 99))
        return { need: needView(n, shelterMap), bundles: fits }
      })
      .filter((o) => o.bundles.length > 0)
    return { data: { items } }
  })

  router.add('GET', '/claims/mine', async ({ actor, query }) => {
    const { limit, cursor } = validate(pageQuerySchema, query)
    return { data: await repo.listClaimsOfVolunteer(actor.volunteerId, limit, cursor) }
  })

  router.add('GET', '/claims/active', async ({ actor, query }) => {
    requireCoordinator(actor)
    const { limit, cursor, status } = validate(
      pageQuerySchema.extend({ status: z.enum(CLAIM_STATUSES).optional() }),
      query,
    )
    return { data: await repo.listActiveClaims(status, limit, cursor) }
  })

  router.add('GET', '/claims/:id', async ({ actor, params }) => {
    const claim = await repo.getClaim(validate(idParam, params.id))
    if (!claim) throw new DomainError('NOT_FOUND', 'That run does not exist.')
    if (!actor.isCoordinator && claim.volunteerId !== actor.volunteerId) {
      throw new DomainError('FORBIDDEN', 'You can only view your own runs.')
    }
    const [timeline, bundle, need] = await Promise.all([
      repo.listTimeline(claim.claimId, 50),
      repo.getBundle(claim.bundleId),
      repo.getNeed(claim.needId),
    ])
    return { data: { claim, bundle, need, timeline: timeline.items } }
  })

  router.add('GET', '/activity', async ({ query }) => {
    const { limit, cursor, entityId } = validate(
      pageQuerySchema.extend({ entityId: idParam.optional() }),
      query,
    )
    return {
      data: entityId
        ? await repo.listTimeline(entityId, limit, cursor)
        : await repo.listFeed(limit, cursor),
    }
  })

  router.add('POST', '/admin/reset-demo', async ({ actor, body }) => {
    requireCoordinator(actor)
    if (!getConfig().demoMode) {
      throw new DomainError('FORBIDDEN', 'Demo reset is disabled in this environment.')
    }
    validate(resetDemoSchema, body)
    const now = new Date()
    const result = await repo.resetAndSeed(buildSeed(now))
    await getStore().putMany([
      eventItem({
        eventId: crypto.randomUUID(),
        type: 'DEMO_RESET',
        actorName: actor.name,
        actorRole: 'COORDINATOR',
        entityIds: {},
        summary: `${actor.name} reset the demo data.`,
        occurredAt: now.toISOString(),
      }),
    ])
    return { data: { ...result, resetAt: now.toISOString() } }
  })
}
