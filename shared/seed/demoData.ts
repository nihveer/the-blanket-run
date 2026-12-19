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
  points: { cinderfold: uid(0x101), quillon: uid(0x102), brambleford: uid(0x103) },
  shelters: { kestrel: uid(0x201), thistledown: uid(0x202), station: uid(0x203) },
  needs: {
    kestrelBlankets: uid(0x401),
    kestrelAdultJackets: uid(0x402),
    thistledownChildJackets: uid(0x403),
    thistledownBlankets: uid(0x404),
    stationBlankets: uid(0x405),
  },
  claims: { delivered: uid(0x501), inTransit: uid(0x502) },
  /** The deliberately contested bundle used in the race and conflict demos. */
  contestedBundle: uid(0x30d),
} as const

export const SEED_VOLUNTEER = { id: 'seed-tamsin', name: 'Tamsin' } as const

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
      pointId: SEED_IDS.points.cinderfold,
      name: 'Cinderfold Community Hall',
      areaLabel: 'Cinderfold (fictional)',
      lat: 28.612,
      lng: 77.205,
      createdAt: created,
    },
    {
      pointId: SEED_IDS.points.quillon,
      name: "Quillon Residents' Office",
      areaLabel: 'Quillon Park (fictional)',
      lat: 28.585,
      lng: 77.23,
      createdAt: created,
    },
    {
      pointId: SEED_IDS.points.brambleford,
      name: 'Brambleford College NSS Room',
      areaLabel: 'Brambleford Campus (fictional)',
      lat: 28.64,
      lng: 77.18,
      createdAt: created,
    },
  ]

  const shelters: Shelter[] = [
    {
      shelterId: SEED_IDS.shelters.kestrel,
      name: 'Kestrel Night Shelter',
      areaLabel: 'Kestrel Chowk (fictional)',
      lat: 28.65,
      lng: 77.23,
      createdAt: created,
    },
    {
      shelterId: SEED_IDS.shelters.thistledown,
      name: 'Thistledown Family Shelter',
      areaLabel: 'Thistledown Nagar (fictional)',
      lat: 28.598,
      lng: 77.16,
      createdAt: created,
    },
    {
      shelterId: SEED_IDS.shelters.station,
      name: 'Ferrymoor Ghat Night Basera',
      areaLabel: 'Ferrymoor Ghat (fictional)',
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
    [0x301, 'B-101', 'cinderfold', 'BLANKET', 5],
    [0x302, 'B-102', 'cinderfold', 'BLANKET', 5],
    [0x303, 'B-103', 'cinderfold', 'BLANKET', 5],
    [0x304, 'B-104', 'cinderfold', 'BLANKET', 5],
    [0x305, 'B-105', 'cinderfold', 'JACKET_ADULT', 4],
    [0x306, 'B-106', 'cinderfold', 'JACKET_ADULT', 4],
    [0x307, 'B-201', 'quillon', 'BLANKET', 5],
    [0x308, 'B-202', 'quillon', 'BLANKET', 5],
    [0x309, 'B-203', 'quillon', 'JACKET_CHILD', 3],
    [0x30a, 'B-204', 'quillon', 'JACKET_CHILD', 3],
    [0x30b, 'B-205', 'quillon', 'JACKET_CHILD', 3],
    [0x30c, 'B-302', 'brambleford', 'JACKET_ADULT', 4],
    [0x30d, 'B-301', 'brambleford', 'BLANKET', 5], // contested bundle
    [0x30e, 'B-303', 'brambleford', 'JACKET_ADULT', 4],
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
    need(N.kestrelBlankets, S.kestrel, 'BLANKET', 'URGENT', 20, 5, 0, 2),
    need(N.kestrelAdultJackets, S.kestrel, 'JACKET_ADULT', 'HIGH', 8, 0, 0, 1),
    need(N.thistledownChildJackets, S.thistledown, 'JACKET_CHILD', 'URGENT', 9, 0, 3, 2),
    need(N.thistledownBlankets, S.thistledown, 'BLANKET', 'NORMAL', 10, 0, 0, 1),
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
      needId: N.kestrelBlankets,
      shelterId: S.kestrel,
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
      needId: N.thistledownChildJackets,
      shelterId: S.thistledown,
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
      actorName: 'Tamsin',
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
      'Kestrel Night Shelter asked for 20 blankets (urgent).',
      { needId: N.kestrelBlankets },
      coord,
    ),
    ev(2, 'CLAIM_CREATED', 110, 'Tamsin claimed B-102 (5 blankets) for Kestrel Night Shelter.', {
      claimId: SEED_IDS.claims.delivered,
      bundleId: delivered.bundleId,
    }),
    ev(3, 'CLAIM_PICKED_UP', 80, 'Tamsin picked up B-102 at Cinderfold Community Hall.', {
      claimId: SEED_IDS.claims.delivered,
    }),
    ev(4, 'CLAIM_DELIVERED', 50, 'Tamsin delivered B-102 to Kestrel Night Shelter.', {
      claimId: SEED_IDS.claims.delivered,
    }),
    ev(
      5,
      'CLAIM_CREATED',
      45,
      'Tamsin claimed B-203 (3 child jackets) for Thistledown Family Shelter.',
      {
        claimId: SEED_IDS.claims.inTransit,
        bundleId: inTransit.bundleId,
      },
    ),
    ev(6, 'CLAIM_PICKED_UP', 20, "Tamsin picked up B-203 at Quillon Residents' Office.", {
      claimId: SEED_IDS.claims.inTransit,
    }),
  ]

  return { points, shelters, bundles, needs, claims, events }
}
