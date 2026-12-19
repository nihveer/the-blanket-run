import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  ActivityEvent,
  Bundle,
  Claim,
  ClaimStatus,
  ItemType,
  Priority,
} from '../../../shared/domain/types'
import { apiRequest } from './client'
import type { NeedView } from './dashboard'

/*
 * Every screen's data, keyed as the master prompt lists them. No optimistic updates:
 * the UI changes only after the server confirms, then the affected keys are invalidated.
 */

const POLL_MS = 30_000

export interface Page<T> {
  items: T[]
  nextCursor?: string
}

export interface Opportunity {
  need: NeedView
  bundles: {
    bundle: Bundle
    point?: { pointId: string; name: string; areaLabel: string }
    approxKm?: number
  }[]
}

export interface RunDetail {
  claim: Claim
  bundle?: Bundle
  need?: NeedView
  timeline: ActivityEvent[]
}

export interface RedirectOption {
  needId: string
  shelterId: string
  shelterName: string
  areaLabel?: string
  priority: Priority
  remaining: number
  isOriginal: boolean
  approxKm?: number
}

export interface PlanRun {
  claimId: string
  bundleLabel: string
  volunteerName: string
  quantity: number
  status: ClaimStatus
}

export interface NeedPlanView {
  before: { requested: number; reserved: number; fulfilled: number; remaining: number }
  after: { requested: number; reserved: number; fulfilled: number; remaining: number }
  autoReleased: PlanRun[]
  flagged: PlanRun[]
}

const get = async <T>(path: string, query?: Record<string, string | undefined>) =>
  (await apiRequest<T>('GET', path, { query })).data

// --- queries ----------------------------------------------------------------------------------

export function useOpportunities(itemType?: ItemType) {
  return useQuery({
    queryKey: ['opportunities', { itemType }],
    queryFn: () => get<{ items: Opportunity[] }>('/opportunities', { itemType }),
    refetchInterval: POLL_MS,
    // Deliberately no refetch on focus: an honest stale view makes conflicts visible.
    refetchOnWindowFocus: false,
  })
}

export function useMyRuns() {
  return useQuery({
    queryKey: ['runs', 'mine'],
    queryFn: () => get<Page<Claim>>('/claims/mine', { limit: '50' }),
    refetchInterval: POLL_MS,
  })
}

export function useRun(claimId: string | undefined) {
  return useQuery({
    queryKey: ['run', claimId],
    queryFn: () => get<RunDetail>(`/claims/${claimId}`),
    enabled: !!claimId,
    refetchInterval: POLL_MS,
  })
}

export function useRedirectOptions(claimId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['redirect-options', claimId],
    queryFn: () => get<{ items: RedirectOption[] }>(`/claims/${claimId}/redirect-options`),
    enabled,
  })
}

export function useNeeds() {
  return useQuery({
    queryKey: ['needs', {}],
    queryFn: () => get<{ items: NeedView[] }>('/needs'),
    refetchInterval: POLL_MS,
  })
}

export function usePointBundles(pointId: string | undefined) {
  return useQuery({
    queryKey: ['bundles', pointId],
    queryFn: () => get<{ items: Bundle[] }>(`/points/${pointId}/bundles`),
    enabled: !!pointId,
    refetchInterval: POLL_MS,
  })
}

export function useActivity(entityId?: string) {
  return useQuery({
    queryKey: ['activity', entityId],
    queryFn: () => get<Page<ActivityEvent>>('/activity', { entityId, limit: '50' }),
    refetchInterval: POLL_MS,
  })
}

export function useBoard(status?: ClaimStatus) {
  return useQuery({
    queryKey: ['board', status],
    queryFn: () => get<Page<Claim>>('/claims/active', { status, limit: '50' }),
    refetchInterval: POLL_MS,
  })
}

// --- mutations --------------------------------------------------------------------------------

/** Everything a claim/run/need/bundle change can affect. Cheap: these are small lists. */
const AFFECTED = [
  ['dashboard'],
  ['opportunities'],
  ['runs'],
  ['run'],
  ['needs'],
  ['points'],
  ['shelters'],
  ['bundles'],
  ['activity'],
  ['board'],
  ['redirect-options'],
]

function useWrite<TVars, TData = unknown>(fn: (vars: TVars) => Promise<TData>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSettled: async () => {
      await Promise.all(AFFECTED.map((queryKey) => qc.invalidateQueries({ queryKey })))
    },
  })
}

const post = async <T>(path: string, body?: unknown) =>
  (await apiRequest<T>('POST', path, { body })).data

export const useClaim = () =>
  useWrite((v: { bundleId: string; needId: string; idempotencyKey: string }) =>
    post<{ claim: Claim; idempotentReplay?: boolean }>('/claims', v),
  )

export const useRunAction = () =>
  useWrite((v: { claimId: string; action: 'pickup' | 'deliver' | 'release' | 'return' }) =>
    post<{ claim: Claim; alreadyProcessed?: boolean }>(`/claims/${v.claimId}/${v.action}`),
  )

export const useRedirect = () =>
  useWrite((v: { claimId: string; targetNeedId: string }) =>
    post<{ claim: Claim }>(`/claims/${v.claimId}/redirect`, { targetNeedId: v.targetNeedId }),
  )

export interface NeedPatchInput {
  needId: string
  expectedVersion: number
  requested?: number
  priority?: Priority
  cancel?: boolean
}

/** Preview of an edit: runs the planner on the server without writing anything. */
export async function previewNeedPatch({ needId, ...body }: NeedPatchInput) {
  return (
    await apiRequest<{ plan: NeedPlanView }>('PATCH', `/needs/${needId}`, {
      body: { ...body, dryRun: true },
    })
  ).data.plan
}

export const usePatchNeed = () =>
  useWrite(
    async ({ needId, ...body }: NeedPatchInput) =>
      (await apiRequest<{ plan: NeedPlanView }>('PATCH', `/needs/${needId}`, { body })).data,
  )

export const useCreateNeed = () =>
  useWrite(
    (v: {
      shelterId: string
      itemType: ItemType
      priority: Priority
      requested: number
      note?: string
    }) => post('/needs', v),
  )

export const useCreateBundle = () =>
  useWrite((v: { pointId: string; itemType: ItemType; quantity: number }) =>
    post<{ bundle: Bundle }>('/bundles', v),
  )

export const useRetireBundle = () =>
  useWrite((v: { bundleId: string; expectedVersion: number }) =>
    post(`/bundles/${v.bundleId}/retire`, { expectedVersion: v.expectedVersion }),
  )

export const useResetDemo = () =>
  useWrite(() =>
    post<{ written: number; resetAt: string }>('/admin/reset-demo', {
      confirm: 'RESET DEMO DATA',
    }),
  )

export interface RaceResult {
  racer: string
  outcome: 'WON' | 'REJECTED'
  code: string
  latencyMs: number
}

export interface RaceLabResponse {
  bundleLabel: string
  attempts: number
  results: RaceResult[]
  winners: number
  rejected: number
  winnerReleased: boolean
  condition: string
  totalMs: number
}

export const useRaceLab = () =>
  useWrite((v: { bundleId: string; needId: string; attempts: number }) =>
    post<RaceLabResponse>('/admin/race-lab', v),
  )
