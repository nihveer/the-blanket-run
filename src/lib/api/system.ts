import { useQuery } from '@tanstack/react-query'
import { apiRequest } from './client'

export interface Me {
  volunteerId: string
  name: string
  isCoordinator: boolean
}

export interface Health {
  ok: boolean
  region: string
  tableReachable: boolean
}

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => (await apiRequest<Me>('GET', '/me')).data,
    staleTime: 5 * 60_000,
  })
}

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: async () => (await apiRequest<Health>('GET', '/health')).data,
    staleTime: 60_000,
  })
}
