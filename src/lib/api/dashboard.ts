import { useQuery } from '@tanstack/react-query'
import type {
  ActivityEvent,
  CollectionPoint,
  ItemType,
  NeedStatus,
  Shelter,
  ShelterNeed,
} from '../../../shared/domain/types'
import { apiRequest } from './client'

/** Live views refresh every 30 s, and only while the tab is visible (zero-bill guardrail). */
const POLL_MS = 30_000

export type Units = Record<ItemType, number>

export interface NeedView extends ShelterNeed {
  status: NeedStatus
  shelter?: { shelterId: string; name: string; areaLabel: string }
}

export interface Dashboard {
  kpis: {
    unitsAvailable: Units
    unitsStillNeeded: number
    unitsDelivered: number
    openNeeds: number
    urgentNeeds: number
    runsInProgress: number
    needsReview: number
  }
  urgentNeeds: NeedView[]
  recentActivity: ActivityEvent[]
}

export interface PointView extends CollectionPoint {
  availableUnits: Units
}

export interface ShelterView extends Shelter {
  activeNeeds: number
  unitsStillNeeded: number
  hasUrgent: boolean
}

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await apiRequest<Dashboard>('GET', '/dashboard')).data,
    refetchInterval: POLL_MS,
  })
}

export function usePoints() {
  return useQuery({
    queryKey: ['points'],
    queryFn: async () => (await apiRequest<{ items: PointView[] }>('GET', '/points')).data.items,
    refetchInterval: POLL_MS,
  })
}

export function useShelters() {
  return useQuery({
    queryKey: ['shelters'],
    queryFn: async () =>
      (await apiRequest<{ items: ShelterView[] }>('GET', '/shelters')).data.items,
    refetchInterval: POLL_MS,
  })
}
