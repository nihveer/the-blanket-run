import { PRIORITY_RANK } from '../../../../shared/domain/types'
import type {
  ActivityEvent,
  Bundle,
  Claim,
  CollectionPoint,
  Shelter,
  ShelterNeed,
} from '../../../../shared/domain/types'

/**
 * The ONLY place key strings are built. Layout is documented in docs/data-model.md.
 * Sparse GSI attributes are present only while an item is in the matching state, so "available"
 * literally is index membership.
 */
export type IndexName = 'GSI1' | 'GSI2' | 'GSI3'

export const pk = {
  point: (id: string) => `POINT#${id}`,
  shelter: (id: string) => `SHELTER#${id}`,
  bundle: (id: string) => `BUNDLE#${id}`,
  need: (id: string) => `NEED#${id}`,
  claim: (id: string) => `CLAIM#${id}`,
  event: (id: string) => `ACT#${id}`,
  idempotency: (volunteerId: string, key: string) => `IDEMP#${volunteerId}#${key}`,
}

export const idx = {
  points: 'POINTS',
  shelters: 'SHELTERS',
  feed: 'FEED',
  activeNeeds: 'ACTIVE_NEEDS',
  activeClaims: 'ACTIVE_CLAIMS',
  bundlesAtPoint: (pointId: string) => `POINT#${pointId}`,
  availableBundles: (itemType: string) => `AVAIL#${itemType}`,
  needsOfShelter: (shelterId: string) => `SHELTER#${shelterId}`,
  claimsOfVolunteer: (sub: string) => `VOLUNTEER#${sub}`,
  claimsOfNeed: (needId: string) => `NEED#${needId}`,
  entityTimeline: (entityId: string) => `ENTITY#${entityId}`,
}

export type Item = Record<string, unknown>

const META = 'META'
const KEY_ATTRS = [
  'PK',
  'SK',
  'GSI1PK',
  'GSI1SK',
  'GSI2PK',
  'GSI2SK',
  'GSI3PK',
  'GSI3SK',
  'entityType',
]

/** Removes storage-only attributes so they never leak into API responses. */
export function stripKeys<T>(item: Item): T {
  const copy: Item = { ...item }
  for (const k of KEY_ATTRS) delete copy[k]
  return copy as T
}

export const ACTIVE_CLAIM_STATES = ['CLAIMED', 'PICKED_UP', 'NEEDS_REVIEW']

export function pointItem(p: CollectionPoint): Item {
  return {
    ...p,
    PK: pk.point(p.pointId),
    SK: META,
    entityType: 'POINT',
    GSI1PK: idx.points,
    GSI1SK: p.name,
  }
}

export function shelterItem(s: Shelter): Item {
  return {
    ...s,
    PK: pk.shelter(s.shelterId),
    SK: META,
    entityType: 'SHELTER',
    GSI1PK: idx.shelters,
    GSI1SK: s.name,
  }
}

export function bundleItem(b: Bundle): Item {
  const item: Item = {
    ...b,
    PK: pk.bundle(b.bundleId),
    SK: META,
    entityType: 'BUNDLE',
    GSI1PK: idx.bundlesAtPoint(b.pointId),
    GSI1SK: `BUNDLE#${b.label}`,
  }
  if (b.status === 'AVAILABLE') {
    item.GSI2PK = idx.availableBundles(b.itemType)
    item.GSI2SK = `${b.pointId}#${b.label}`
  }
  return item
}

export function needItem(n: ShelterNeed): Item {
  const item: Item = {
    ...n,
    PK: pk.need(n.needId),
    SK: META,
    entityType: 'NEED',
    GSI1PK: idx.needsOfShelter(n.shelterId),
    GSI1SK: `NEED#${n.createdAt}`,
  }
  if (!n.isCancelled) {
    item.GSI2PK = idx.activeNeeds
    item.GSI2SK = `${PRIORITY_RANK[n.priority]}#${n.createdAt}`
  }
  return item
}

export function claimItem(c: Claim): Item {
  const item: Item = {
    ...c,
    PK: pk.claim(c.claimId),
    SK: META,
    entityType: 'CLAIM',
    GSI1PK: idx.claimsOfVolunteer(c.volunteerId),
    GSI1SK: `CLAIM#${c.createdAt}`,
    GSI2PK: idx.claimsOfNeed(c.needId),
    GSI2SK: `CLAIM#${c.createdAt}`,
  }
  if (ACTIVE_CLAIM_STATES.includes(c.status)) {
    item.GSI3PK = idx.activeClaims
    item.GSI3SK = `${c.status}#${c.createdAt}`
  }
  return item
}

export function eventItem(e: ActivityEvent): Item {
  const subject = e.entityIds.claimId ?? e.entityIds.needId ?? e.entityIds.bundleId
  const item: Item = {
    ...e,
    PK: pk.event(e.eventId),
    SK: META,
    entityType: 'EVENT',
    GSI1PK: idx.feed,
    GSI1SK: `${e.occurredAt}#${e.eventId}`,
  }
  if (subject) {
    item.GSI2PK = idx.entityTimeline(subject)
    item.GSI2SK = e.occurredAt
  }
  return item
}
