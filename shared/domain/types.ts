export const ITEM_TYPES = ['BLANKET', 'JACKET_ADULT', 'JACKET_CHILD'] as const
export type ItemType = (typeof ITEM_TYPES)[number]

export const PRIORITIES = ['URGENT', 'HIGH', 'NORMAL'] as const
export type Priority = (typeof PRIORITIES)[number]
/** Lower rank = more urgent. Used for sorting and for the `ACTIVE_NEEDS` index sort key. */
export const PRIORITY_RANK: Record<Priority, number> = { URGENT: 1, HIGH: 2, NORMAL: 3 }

export const BUNDLE_STATUSES = [
  'AVAILABLE',
  'RESERVED',
  'IN_TRANSIT',
  'DELIVERED',
  'RETIRED',
] as const
export type BundleStatus = (typeof BUNDLE_STATUSES)[number]

export const CLAIM_STATUSES = [
  'CLAIMED',
  'PICKED_UP',
  'DELIVERED',
  'RELEASED',
  'AUTO_RELEASED',
  'NEEDS_REVIEW',
  'RETURNED',
] as const
export type ClaimStatus = (typeof CLAIM_STATUSES)[number]

/** Claims that count toward a need's `reserved` quantity. NEEDS_REVIEW claims are detached. */
export const RESERVING_STATUSES: readonly ClaimStatus[] = ['CLAIMED', 'PICKED_UP']
/** Claims that are still in play (shown on the coordinator board). */
export const ACTIVE_CLAIM_STATUSES: readonly ClaimStatus[] = [
  'CLAIMED',
  'PICKED_UP',
  'NEEDS_REVIEW',
]

export type ReviewReason = 'NEED_REDUCED' | 'NEED_CANCELLED'

export type NeedStatus = 'OPEN' | 'IN_PROGRESS' | 'FULFILLED' | 'CANCELLED'

export interface CollectionPoint {
  pointId: string
  name: string
  areaLabel: string
  lat: number
  lng: number
  createdAt: string
}

export interface Shelter {
  shelterId: string
  name: string
  areaLabel: string
  lat: number
  lng: number
  createdAt: string
}

/** An indivisible, pre-packed unit at a collection point. This is what volunteers claim. */
export interface Bundle {
  bundleId: string
  label: string
  pointId: string
  itemType: ItemType
  quantity: number
  status: BundleStatus
  claimId?: string
  version: number
  createdAt: string
  updatedAt: string
}

export interface ShelterNeed {
  needId: string
  shelterId: string
  itemType: ItemType
  priority: Priority
  requested: number
  reserved: number
  fulfilled: number
  /** Stored, not derived: DynamoDB conditions cannot do arithmetic. See docs/data-model.md. */
  remaining: number
  isCancelled: boolean
  note?: string
  version: number
  createdAt: string
  updatedAt: string
}

export interface Claim {
  claimId: string
  bundleId: string
  pointId: string
  needId: string
  shelterId: string
  itemType: ItemType
  quantity: number
  volunteerId: string
  volunteerName: string
  status: ClaimStatus
  reviewReason?: ReviewReason
  originalNeedId?: string
  isSimulation: boolean
  createdAt: string
  pickedUpAt?: string
  deliveredAt?: string
  updatedAt: string
  version: number
}

export type ActivityType =
  | 'BUNDLE_CREATED'
  | 'BUNDLE_RETIRED'
  | 'NEED_CREATED'
  | 'NEED_UPDATED'
  | 'NEED_CANCELLED'
  | 'CLAIM_CREATED'
  | 'CLAIM_REJECTED'
  | 'CLAIM_RELEASED'
  | 'CLAIM_AUTO_RELEASED'
  | 'CLAIM_FLAGGED'
  | 'CLAIM_PICKED_UP'
  | 'CLAIM_REDIRECTED'
  | 'CLAIM_RETURNED'
  | 'CLAIM_DELIVERED'
  | 'DEMO_RESET'
  | 'RACE_LAB_RUN'

export interface ActivityEvent {
  eventId: string
  type: ActivityType
  actorName: string
  actorRole: 'COORDINATOR' | 'VOLUNTEER' | 'SYSTEM'
  /** Ids of the entities involved, e.g. { claimId, needId, bundleId }. */
  entityIds: Record<string, string>
  /** Safe, human-readable text. Never includes personal data beyond a first name. */
  summary: string
  occurredAt: string
}

export const ITEM_LABEL: Record<ItemType, string> = {
  BLANKET: 'blankets',
  JACKET_ADULT: 'adult jackets',
  JACKET_CHILD: 'child jackets',
}
