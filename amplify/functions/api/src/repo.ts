import type {
  ActivityEvent,
  Bundle,
  Claim,
  CollectionPoint,
  ItemType,
  Shelter,
  ShelterNeed,
} from '../../../../shared/domain/types'
import { ITEM_TYPES } from '../../../../shared/domain/types'
import type { SeedData } from '../../../../shared/seed/demoData'
import {
  bundleItem,
  claimItem,
  eventItem,
  idx,
  needItem,
  pk,
  pointItem,
  shelterItem,
  stripKeys,
} from './keys'
import { getStore } from './store'
import type { Page } from './store'

/** Read-side repositories. Every list goes through a key-condition Query, never a Scan. */

const clean = <T>(page: Page): { items: T[]; nextCursor?: string } => ({
  items: page.items.map((i) => stripKeys<T>(i)),
  nextCursor: page.nextCursor,
})

async function getOne<T>(key: string): Promise<T | undefined> {
  const item = await getStore().get(key)
  return item ? stripKeys<T>(item) : undefined
}

export const getPoint = (id: string) => getOne<CollectionPoint>(pk.point(id))
export const getShelter = (id: string) => getOne<Shelter>(pk.shelter(id))
export const getBundle = (id: string) => getOne<Bundle>(pk.bundle(id))
export const getNeed = (id: string) => getOne<ShelterNeed>(pk.need(id))
export const getClaim = (id: string) => getOne<Claim>(pk.claim(id))

export async function listPoints(): Promise<CollectionPoint[]> {
  return clean<CollectionPoint>(await getStore().query({ index: 'GSI1', partition: idx.points }))
    .items
}

export async function listShelters(): Promise<Shelter[]> {
  return clean<Shelter>(await getStore().query({ index: 'GSI1', partition: idx.shelters })).items
}

export async function listBundlesAtPoint(pointId: string): Promise<Bundle[]> {
  return clean<Bundle>(
    await getStore().query({ index: 'GSI1', partition: idx.bundlesAtPoint(pointId) }),
  ).items
}

export async function listAvailableBundles(itemType?: ItemType): Promise<Bundle[]> {
  const types = itemType ? [itemType] : ITEM_TYPES
  const pages = await Promise.all(
    types.map((t) => getStore().query({ index: 'GSI2', partition: idx.availableBundles(t) })),
  )
  return pages.flatMap((p) => clean<Bundle>(p).items)
}

export async function listNeedsOfShelter(shelterId: string): Promise<ShelterNeed[]> {
  return clean<ShelterNeed>(
    await getStore().query({ index: 'GSI1', partition: idx.needsOfShelter(shelterId) }),
  ).items
}

/** Needs that are not cancelled, most urgent first. */
export async function listActiveNeeds(): Promise<ShelterNeed[]> {
  return clean<ShelterNeed>(await getStore().query({ index: 'GSI2', partition: idx.activeNeeds }))
    .items
}

export async function listClaimsOfVolunteer(sub: string, limit: number, cursor?: string) {
  return clean<Claim>(
    await getStore().query({
      index: 'GSI1',
      partition: idx.claimsOfVolunteer(sub),
      ascending: false,
      limit,
      cursor,
    }),
  )
}

export async function listClaimsOfNeed(needId: string): Promise<Claim[]> {
  return clean<Claim>(
    await getStore().query({ index: 'GSI2', partition: idx.claimsOfNeed(needId) }),
  ).items
}

export async function listActiveClaims(status: string | undefined, limit: number, cursor?: string) {
  return clean<Claim>(
    await getStore().query({
      index: 'GSI3',
      partition: idx.activeClaims,
      skPrefix: status ? `${status}#` : undefined,
      ascending: false,
      limit,
      cursor,
    }),
  )
}

export async function listFeed(limit: number, cursor?: string) {
  return clean<ActivityEvent>(
    await getStore().query({
      index: 'GSI1',
      partition: idx.feed,
      ascending: false,
      limit,
      cursor,
    }),
  )
}

export async function listTimeline(entityId: string, limit: number, cursor?: string) {
  return clean<ActivityEvent>(
    await getStore().query({
      index: 'GSI2',
      partition: idx.entityTimeline(entityId),
      ascending: false,
      limit,
      cursor,
    }),
  )
}

/** Wipes the table and loads the fictional seed. Callers must have checked role and DEMO_MODE. */
export async function resetAndSeed(seed: SeedData): Promise<{ deleted: number; written: number }> {
  const store = getStore()
  const deleted = await store.deleteAll()
  const items = [
    ...seed.points.map(pointItem),
    ...seed.shelters.map(shelterItem),
    ...seed.bundles.map(bundleItem),
    ...seed.needs.map(needItem),
    ...seed.claims.map(claimItem),
    ...seed.events.map(eventItem),
  ]
  await store.putMany(items)
  return { deleted, written: items.length }
}

export { eventItem }
