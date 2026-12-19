import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import type { Claim, ClaimStatus } from '../../shared/domain/types'
import { ActivityList, ClaimChip, PageHeader, UpdatedAgo } from '@/components/app/Common'
import { RunActions } from '@/components/app/RunActions'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Callout, ErrorState } from '@/components/ui/Callout'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Field'
import { LoadingState } from '@/components/ui/Skeleton'
import { usePoints, useShelters } from '@/lib/api/dashboard'
import { friendlyMessage } from '@/lib/api/errors'
import { useActivity, useBoard, useResetDemo } from '@/lib/api/runs'
import { useActor } from '@/lib/auth/useActor'
import { localTime, units } from '@/lib/format'

export function ActivityPage() {
  const q = useActivity()
  return (
    <section aria-labelledby="page-title">
      <PageHeader
        title="Activity"
        kicker="everything, as it happened"
        right={
          <UpdatedAgo
            at={q.dataUpdatedAt || undefined}
            busy={q.isFetching}
            onRefresh={() => void q.refetch()}
          />
        }
      >
        Claims, pickups, deliveries and need changes, newest first. Automatic changes are marked.
      </PageHeader>
      <Card>
        {q.isPending ? (
          <LoadingState label="Loading activity" />
        ) : q.error ? (
          <ErrorState message={friendlyMessage(q.error)} onRetry={() => void q.refetch()} />
        ) : (
          <ActivityList items={q.data.items} empty="Nothing has happened yet tonight." />
        )}
      </Card>
    </section>
  )
}

function NotForVolunteers() {
  return (
    <EmptyState title="Coordinators only">
      This page is for coordinators. Ask a coordinator to add you to the COORDINATORS group.
    </EmptyState>
  )
}

const COLUMNS: { status: ClaimStatus; title: string; help: string }[] = [
  {
    status: 'NEEDS_REVIEW',
    title: 'Review queue',
    help: 'Goods in hand that a shelter no longer needs.',
  },
  { status: 'CLAIMED', title: 'Claimed', help: 'Waiting to be picked up.' },
  { status: 'PICKED_UP', title: 'In transit', help: 'On the way to a shelter.' },
]

export function BoardPage() {
  const actor = useActor()
  const q = useBoard()
  const points = usePoints()
  const shelters = useShelters()
  const name = useMemo(
    () => ({
      p: (id: string) => points.data?.find((x) => x.pointId === id)?.name,
      s: (id: string) => shelters.data?.find((x) => x.shelterId === id)?.name,
    }),
    [points.data, shelters.data],
  )
  if (!actor.isCoordinator) return <NotForVolunteers />
  const items: Claim[] = q.data?.items ?? []

  return (
    <section aria-labelledby="page-title">
      <PageHeader
        title="Run board"
        kicker="every run in play"
        right={
          <UpdatedAgo
            at={q.dataUpdatedAt || undefined}
            busy={q.isFetching}
            onRefresh={() => void q.refetch()}
          />
        }
      >
        Active runs by stage. Anything in the review queue needs a decision: redirect it to another
        shelter or return it.
      </PageHeader>
      {q.isPending ? (
        <LoadingState label="Loading runs" />
      ) : q.error ? (
        <ErrorState message={friendlyMessage(q.error)} onRetry={() => void q.refetch()} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          {COLUMNS.map((col) => {
            const runs = items.filter((c) => c.status === col.status)
            return (
              <Card
                key={col.status}
                className={
                  col.status === 'NEEDS_REVIEW' && runs.length ? 'ring-2 ring-lantern/70' : ''
                }
              >
                <h2 className="m-0 text-lg text-ice">
                  {col.title} <span className="text-ice-muted">({runs.length})</span>
                </h2>
                <p className="m-0 mb-3 text-xs text-ice-muted">{col.help}</p>
                {runs.length ? (
                  <ul className="m-0 grid list-none gap-3 p-0">
                    {runs.map((c) => (
                      <li key={c.claimId} className="grid gap-2 rounded-md bg-night-deep/60 p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <ClaimChip status={c.status} />
                          <Link to={`/runs/${c.claimId}`} className="text-sm text-frost underline">
                            {units(c.quantity, c.itemType)}
                          </Link>
                        </div>
                        <p className="m-0 text-sm text-ice-muted">
                          {c.volunteerName} · {name.p(c.pointId) ?? 'Point'} →{' '}
                          {name.s(c.shelterId) ?? 'Shelter'} · {localTime(c.updatedAt)}
                        </p>
                        {c.status === 'NEEDS_REVIEW' ? (
                          <RunActions
                            claim={c}
                            shelterName={name.s(c.shelterId)}
                            pointName={name.p(c.pointId)}
                          />
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="m-0 text-sm text-ice-muted">None right now.</p>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </section>
  )
}

export function ResetDemoPage() {
  const actor = useActor()
  const reset = useResetDemo()
  const [typed, setTyped] = useState('')
  const recent = useActivity()
  if (!actor.isCoordinator) return <NotForVolunteers />
  const ok = typed.trim() === 'RESET DEMO DATA'

  return (
    <section aria-labelledby="page-title">
      <PageHeader title="Reset demo data" kicker="a fresh winter night">
        Wipes every bundle, need, run and activity entry, then loads the fictional demo set again: 3
        collection points, 3 shelters and their needs. Use it before a demo or after testing.
      </PageHeader>
      <Card className="grid max-w-xl gap-4">
        <Callout title="This can't be undone">
          Everything currently in the demo, including runs other people have claimed, is replaced.
        </Callout>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            reset.mutate(undefined, {
              onSuccess: (r) => {
                toast.success(`Demo data loaded (${r.written} records).`)
                setTyped('')
              },
              onError: (err) => toast.error(friendlyMessage(err)),
            })
          }}
        >
          <Field
            label='Type "RESET DEMO DATA" to confirm'
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
          <div>
            <Button type="submit" variant="danger" disabled={!ok} pending={reset.isPending}>
              {reset.isPending ? 'Resetting…' : 'Reset demo data'}
            </Button>
          </div>
        </form>
        {recent.data?.items[0]?.type === 'DEMO_RESET' ? (
          <p className="m-0 text-sm text-ice-muted">
            Last reset {localTime(recent.data.items[0].occurredAt)}.
          </p>
        ) : null}
      </Card>
    </section>
  )
}
