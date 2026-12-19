import { PRIORITY_RANK } from './types'
import type { NeedStatus, Priority, ShelterNeed } from './types'

/** Derived on read and never stored, so it cannot drift from the numbers. */
export function needStatus(
  n: Pick<ShelterNeed, 'isCancelled' | 'requested' | 'fulfilled' | 'reserved'>,
): NeedStatus {
  if (n.isCancelled) return 'CANCELLED'
  if (n.requested > 0 && n.fulfilled >= n.requested) return 'FULFILLED'
  if (n.fulfilled + n.reserved > 0) return 'IN_PROGRESS'
  return 'OPEN'
}

/** Great-circle distance (haversine) in km. Coordinates are fictional; shown as "approx. km". */
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function roundKm(km: number): number {
  return Math.round(km * 10) / 10
}

/** Sort comparator: most urgent first, then oldest first. */
export function byPriorityThenAge(
  a: { priority: Priority; createdAt: string },
  b: { priority: Priority; createdAt: string },
): number {
  return (
    PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.createdAt.localeCompare(b.createdAt)
  )
}
