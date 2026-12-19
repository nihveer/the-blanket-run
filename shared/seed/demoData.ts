import type {
  ActivityEvent,
  Bundle,
  Claim,
  CollectionPoint,
  ItemType,
  Shelter,
  ShelterNeed,
} from '../domain/types'

/**
 * Fictional demo dataset. Every organisation and person here is invented.
 * Ids are fixed so tests and the demo video are reproducible; timestamps are relative to `now`.
 */
const uid = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`

export const SEED_IDS = {
  points: { kohra: uid(0x101), gulmohar: uid(0x102), sunrise: uid(0x103) },
  shelters: { ujala: uid(0x201), aasra: uid(0x202), station: uid(0x203) },
  needs: {
    ujalaBlankets: uid(0x401),
    ujalaAdultJackets: uid(0x402),
    aasraChildJackets: uid(0x403),
    aasraBlankets: uid(0x404),
    stationBlankets: uid(0x405),
  },
  claims: { delivered: uid(0x501), inTransit: uid(0x502) },
  /** The deliberately contested bundle used in the race and conflict demos. */
  contestedBundle: uid(0x30d),
} as const

export const SEED_VOLUNTEER = { id: 'seed-meera', name: 'Meera' } as const

export interface SeedData {
  points: CollectionPoint[]
  shelters: Shelter[]
  bundles: Bundle[]
  needs: ShelterNeed[]
  claims: Claim[]
  events: ActivityEvent[]
}

export function buildSeed(now: Date = new Date()): SeedData {
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString()
  const created = ago(180)

  const points: CollectionPoint[] = [
    {
      pointId: SEED_IDS.points.kohra,
      name: 'Kohra Community Hall',
      areaLabel: 'Kohra (fictional)',
      lat: 28.612,
      lng: 77.205,
      createdAt: created,
    },
    {
      pointId: SEED_IDS.points.gulmohar,
      name: "Gulmohar Residents' Office",
      areaLabel: 'Gulmohar Park (fictional)',
      lat: 28.585,
      lng: 77.23,
      createdAt: created,
    },
    {
      pointId: SEED_IDS.points.sunrise,
      name: 'Sunrise College NSS Room',
      areaLabel: 'Sunrise Campus (fictional)',
      lat: 28.64,
      lng: 77.18,
      createdAt: created,
    },
  ]

  const shelters: Shelter[] = [
    {
      shelterId: SEED_IDS.shelters.ujala,
      name: 'Ujala Night Shelter',
      areaLabel: 'Ujala Chowk (fictional)',
      lat: 28.65,
      lng: 77.23,
      createdAt: created,
    },
    {
      shelterId: SEED_IDS.shelters.aasra,
      name: 'Aasra Family Shelter',
      areaLabel: 'Aasra Nagar (fictional)',
      lat: 28.598,
      lng: 77.16,
      createdAt: created,
    },
    {
      shelterId: SEED_IDS.shelters.station,
      name: 'Station Road Rain Basera',
      areaLabel: 'Station Road (fictional)',
      lat: 28.57,
      lng: 77.2,
      createdAt: created,
    },
  ]

  type BundleSeed = [
    n: number,
    label: string,
    point: keyof typeof SEED_IDS.points,
    type: ItemType,
    qty: number,
  ]
  const bundleSeeds: BundleSeed[] = [
    [0x301, 'B-101', 'kohra', 'BLANKET', 5],
    [0x302, 'B-102', 'kohra', 'BLANKET', 5],
    [0x303, 'B-103', 'kohra', 'BLANKET', 5],
    [0x304, 'B-104', 'kohra', 'BLANKET', 5],
    [0x305, 'B-105', 'kohra', 'JACKET_ADULT', 4],
    [0x306, 'B-106', 'kohra', 'JACKET_ADULT', 4],
    [0x307, 'B-201', 'gulmohar', 'BLANKET', 5],
    [0x308, 'B-202', 'gulmohar', 'BLANKET', 5],
    [0x309, 'B-203', 'gulmohar', 'JACKET_CHILD', 3],
    [0x30a, 'B-204', 'gulmohar', 'JACKET_CHILD', 3],
    [0x30b, 'B-205', 'gulmohar', 'JACKET_CHILD', 3],
    [0x30c, 'B-302', 'sunrise', 'JACKET_ADULT', 4],
    [0x30d, 'B-301', 'sunrise', 'BLANKET', 5], // contested bundle
    [0x30e, 'B-303', 'sunrise', 'JACKET_ADULT', 4],
  ]
  const bundles: Bundle[] = bundleSeeds.map(([n, label, point, itemType, quantity]) => ({
    bundleId: uid(n),
    label,
    pointId: SEED_IDS.points[point],
    itemType,
    quantity,
    status: 'AVAILABLE',
    version: 1,
    createdAt: created,
    updatedAt: created,
  }))
  const bundle = (label: string) => bundles.find((b) => b.label === label)!

  const need = (
    needId: string,
    shelterId: string,
    itemType: ItemType,
    priority: ShelterNeed['priority'],
    requested: number,
    fulfilled: number,
    reserved: number,
    version: number,
  ): ShelterNeed => ({
    needId,
    shelterId,
    itemType,
    priority,
    requested,
    reserved,
    fulfilled,
    remaining: requested - fulfilled - reserved,
    isCancelled: false,
    version,
    createdAt: created,
    updatedAt: ago(30),
  })
  const N = SEED_IDS.needs
  const S = SEED_IDS.shelters
  const needs: ShelterNeed[] = [
    need(N.ujalaBlankets, S.ujala, 'BLANKET', 'URGENT', 20, 5, 0, 2),
    need(N.ujalaAdultJackets, S.ujala, 'JACKET_ADULT', 'HIGH', 8, 0, 0, 1),
    need(N.aasraChildJackets, S.aasra, 'JACKET_CHILD', 'URGENT', 9, 0, 3, 2),
    need(N.aasraBlankets, S.aasra, 'BLANKET', 'NORMAL', 10, 0, 0, 1),
    need(N.stationBlankets, S.station, 'BLANKET', 'HIGH', 15, 0, 0, 1),
  ]

  // History: one delivered run and one run currently in transit, both by a fictional volunteer.
  const delivered = bundle('B-102')
  const inTransit = bundle('B-203')
  delivered.status = 'DELIVERED'
  delivered.claimId = SEED_IDS.claims.delivered
  delivered.version = 4
  delivered.updatedAt = ago(50)
  inTransit.status = 'IN_TRANSIT'
  inTransit.claimId = SEED_IDS.claims.inTransit
  inTransit.version = 3
  inTransit.updatedAt = ago(20)

  const claims: Claim[] = [
    {
      claimId: SEED_IDS.claims.delivered,
      bundleId: delivered.bundleId,
      pointId: delivered.pointId,
      needId: N.ujalaBlankets,
      shelterId: S.ujala,
      itemType: 'BLANKET',
      quantity: 5,
      volunteerId: SEED_VOLUNTEER.id,
      volunteerName: SEED_VOLUNTEER.name,
      status: 'DELIVERED',
      isSimulation: false,
      createdAt: ago(110),
      pickedUpAt: ago(80),
      deliveredAt: ago(50),
      updatedAt: ago(50),
      version: 3,
    },
    {
      claimId: SEED_IDS.claims.inTransit,
      bundleId: inTransit.bundleId,
      pointId: inTransit.pointId,
      needId: N.aasraChildJackets,
      shelterId: S.aasra,
      itemType: 'JACKET_CHILD',
      quantity: 3,
      volunteerId: SEED_VOLUNTEER.id,
      volunteerName: SEED_VOLUNTEER.name,
      status: 'PICKED_UP',
      isSimulation: false,
      createdAt: ago(45),
      pickedUpAt: ago(20),
      updatedAt: ago(20),
      version: 2,
    },
  ]

  const ev = (
    n: number,
    type: ActivityEvent['type'],
    minutes: number,
    summary: string,
    entityIds: Record<string, string>,
    actor: Pick<ActivityEvent, 'actorName' | 'actorRole'> = {
      actorName: 'Meera',
      actorRole: 'VOLUNTEER',
    },
  ): ActivityEvent => ({
    eventId: uid(0x600 + n),
    type,
    ...actor,
    entityIds,
    summary,
    occurredAt: ago(minutes),
  })
  const coord = { actorName: 'Coordinator', actorRole: 'COORDINATOR' } as const
  const events: ActivityEvent[] = [
    ev(
      1,
      'NEED_CREATED',
      170,
      'Ujala Night Shelter asked for 20 blankets (urgent).',
      { needId: N.ujalaBlankets },
      coord,
    ),
    ev(2, 'CLAIM_CREATED', 110, 'Meera claimed B-102 (5 blankets) for Ujala Night Shelter.', {
      claimId: SEED_IDS.claims.delivered,
      bundleId: delivered.bundleId,
    }),
    ev(3, 'CLAIM_PICKED_UP', 80, 'Meera picked up B-102 at Kohra Community Hall.', {
      claimId: SEED_IDS.claims.delivered,
    }),
    ev(4, 'CLAIM_DELIVERED', 50, 'Meera delivered B-102 to Ujala Night Shelter.', {
      claimId: SEED_IDS.claims.delivered,
    }),
    ev(5, 'CLAIM_CREATED', 45, 'Meera claimed B-203 (3 child jackets) for Aasra Family Shelter.', {
      claimId: SEED_IDS.claims.inTransit,
      bundleId: inTransit.bundleId,
    }),
    ev(6, 'CLAIM_PICKED_UP', 20, "Meera picked up B-203 at Gulmohar Residents' Office.", {
      claimId: SEED_IDS.claims.inTransit,
    }),
  ]

  return { points, shelters, bundles, needs, claims, events }
}
