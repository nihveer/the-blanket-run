import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import type { Claim } from '../../shared/domain/types'
import { BundleTag } from '@/components/brand/BundleTag'
import type { StampTone } from '@/components/brand/BundleTag'
import { ActivityList, ClaimChip, PageHeader, UpdatedAgo } from '@/components/app/Common'
import { RunActions } from '@/components/app/RunActions'
import { Card } from '@/components/ui/Card'
import { ErrorState } from '@/components/ui/Callout'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingState } from '@/components/ui/Skeleton'
import { usePoints, useShelters } from '@/lib/api/dashboard'
import { friendlyMessage } from '@/lib/api/errors'
import { useMyRuns, useRun } from '@/lib/api/runs'
import { ACTIVE_RUN, localTime, units } from '@/lib/format'

const STAMP: Partial<Record<Claim['status'], { tone: StampTone; label: string }>> = {
  CLAIMED: { tone: 'claimed', label: 'CLAIMED' },
  PICKED_UP: { tone: 'transit', label: 'IN TRANSIT' },
  DELIVERED: { tone: 'delivered', label: 'DELIVERED' },
  NEEDS_REVIEW: { tone: 'review', label: 'REVIEW' },
}

const NOTE: Partial<Record<Claim['status'], string>> = {
  CLAIMED: 'go pick it up',
  PICKED_UP: 'on its way',
  NEEDS_REVIEW: 'plans changed',
  DELIVERED: 'warm tonight',
}

/** Shelter and point names for runs (runs store ids only). */
function usePlaceNames() {
  const points = usePoints()
  const shelters = useShelters()
  return useMemo(
    () => ({
      point: (id: string) => points.data?.find((p) => p.pointId === id)?.name,
      shelter: (id: string) => shelters.data?.find((s) => s.shelterId === id)?.name,
    }),
    [points.data, shelters.data],
  )
}

function RunCard({ claim, i }: { claim: Claim; i: number }) {
  const names = usePlaceNames()
  const shelter = names.shelter(claim.shelterId)
  const point = names.point(claim.pointId)
  return (
    <BundleTag
      code={units(claim.quantity, claim.itemType)}
      note={NOTE[claim.status]}
      urgent={claim.status === 'NEEDS_REVIEW'}
      tilt={i % 2 ? 'r' : 'l'}
      meta={`${point ?? 'Collection point'} → ${shelter ?? 'Shelter'} · claimed ${localTime(claim.createdAt)}`}
      stamp={STAMP[claim.status]}
    >
      <div className="mb-3 flex items-center gap-2">
        <ClaimChip status={claim.status} />
        <Link to={`/runs/${claim.claimId}`} className="text-sm text-stamp underline">
          Details
        </Link>
      </div>
      <div className="rounded-md bg-night p-3 text-ice">
        <RunActions claim={claim} shelterName={shelter} pointName={point} />
        {!ACTIVE_RUN.includes(claim.status) && claim.status !== 'AUTO_RELEASED' ? (
          <p className="m-0 text-sm text-ice-muted">
            {claim.status === 'DELIVERED'
              ? `Delivered ${localTime(claim.deliveredAt)}. Thank you.`
              : 'This run is closed.'}
          </p>
        ) : null}
      </div>
    </BundleTag>
  )
}

export function MyRunsPage() {
  const q = useMyRuns()
  const [tab, setTab] = useState<'active' | 'done'>('active')
  const all = q.data?.items ?? []
  const active = all.filter((c) => ACTIVE_RUN.includes(c.status))
  const done = all.filter((c) => !ACTIVE_RUN.includes(c.status))
  const shown = tab === 'active' ? active : done

  return (
    <section aria-labelledby="page-title">
      <PageHeader
        title="My runs"
        kicker="your bundles, your route"
        right={
          <UpdatedAgo
            at={q.dataUpdatedAt || undefined}
            busy={q.isFetching}
            onRefresh={() => void q.refetch()}
          />
        }
      >
        Every run you've claimed, with the one next step it needs.
      </PageHeader>

      <div role="tablist" aria-label="Runs" className="mb-5 flex gap-2">
        {(
          [
            ['active', `Active (${active.length})`],
            ['done', `Completed (${done.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`min-h-10 rounded-full px-4 text-sm ${tab === key ? 'bg-lantern text-lantern-ink' : 'glass text-ice-muted hover:text-ice'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {q.isPending ? (
        <LoadingState label="Loading your runs" />
      ) : q.error ? (
        <ErrorState message={friendlyMessage(q.error)} onRetry={() => void q.refetch()} />
      ) : shown.length === 0 ? (
        <EmptyState
          title={tab === 'active' ? 'No active runs' : 'Nothing completed yet'}
          action={
            <Link
              to="/runs/find"
              className="btn-amber inline-flex rounded-lg px-4 py-2 no-underline"
            >
              Find a run
            </Link>
          }
        >
          {tab === 'active'
            ? 'Claim a bundle from Find a run and it will show up here.'
            : 'Delivered, released and returned runs will appear here.'}
        </EmptyState>
      ) : (
        <ul className="m-0 grid list-none gap-5 p-0 md:grid-cols-2">
          {shown.map((c, i) => (
            <li key={c.claimId}>
              <RunCard claim={c} i={i} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function RunDetailPage() {
  const { claimId } = useParams()
  const q = useRun(claimId)
  const names = usePlaceNames()

  if (q.isPending) return <LoadingState label="Loading the run" />
  if (q.error)
    return <ErrorState message={friendlyMessage(q.error)} onRetry={() => void q.refetch()} />
  const { claim, bundle, timeline } = q.data
  const shelter = names.shelter(claim.shelterId)
  const point = names.point(claim.pointId)

  return (
    <section aria-labelledby="page-title">
      <Link to="/runs/mine" className="mt-2 inline-flex items-center gap-1 text-sm text-frost">
        <ArrowLeft size={16} aria-hidden="true" /> My runs
      </Link>
      <PageHeader title={bundle?.label ?? 'Run'} kicker={NOTE[claim.status]}>
        {units(claim.quantity, claim.itemType)} from {point ?? 'the collection point'} to{' '}
        {shelter ?? 'the shelter'}.
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <Card className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <ClaimChip status={claim.status} />
            <span className="text-sm text-ice-muted">Volunteer: {claim.volunteerName}</span>
          </div>
          <dl className="m-0 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-ice-muted">Claimed</dt>
              <dd className="m-0">{localTime(claim.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-ice-muted">Picked up</dt>
              <dd className="m-0">{localTime(claim.pickedUpAt) || '–'}</dd>
            </div>
            <div>
              <dt className="text-ice-muted">Delivered</dt>
              <dd className="m-0">{localTime(claim.deliveredAt) || '–'}</dd>
            </div>
          </dl>
          <RunActions claim={claim} shelterName={shelter} pointName={point} />
        </Card>
        <Card>
          <h2 className="m-0 mb-4 text-lg text-ice">Timeline</h2>
          <ActivityList items={timeline} empty="No events yet." />
        </Card>
      </div>
    </section>
  )
}
