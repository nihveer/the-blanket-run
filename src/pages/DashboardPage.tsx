import { Suspense, lazy } from 'react'
import { House, MapPin, Package } from 'lucide-react'
import { Link } from 'react-router'
import { ITEM_LABEL } from '../../shared/domain/types'
import { BlanketIllustration } from '@/components/brand/Logo'
import { KpiCard } from '@/components/ui/KpiCard'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { ErrorState } from '@/components/ui/Callout'
import { ActivityList } from '@/components/app/Common'
import { Skeleton } from '@/components/ui/Skeleton'
import { StatusChip } from '@/components/ui/StatusChip'
import { useDashboard, usePoints, useShelters } from '@/lib/api/dashboard'
import type { NeedView } from '@/lib/api/dashboard'
import { friendlyMessage } from '@/lib/api/errors'

// Leaflet is only needed here, so it loads in its own chunk.
const ReliefMap = lazy(() => import('@/components/map/ReliefMap'))

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

function UrgentNeedCard({ need, featured }: { need: NeedView; featured: boolean }) {
  const urgent = need.priority === 'URGENT'
  return (
    <article
      className={`glass flex flex-col gap-4 rounded-xl p-5 sm:flex-row sm:items-center ${featured ? '' : 'opacity-95'}`}
    >
      <div className="grid size-14 shrink-0 place-items-center rounded-xl bg-night-deep/80 text-lantern">
        <House size={28} aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip tone={urgent ? 'danger' : need.priority === 'HIGH' ? 'warn' : 'info'}>
            {need.priority}
          </StatusChip>
          <span className="text-sm text-ice-muted">
            {need.shelter?.name ?? 'Shelter'} · {need.shelter?.areaLabel}
          </span>
        </div>
        <h3 className="m-0 mt-1.5 font-sans text-xl font-medium text-ice">
          {need.remaining} {ITEM_LABEL[need.itemType]} still needed
        </h3>
        <div className="mt-2">
          <ProgressBar
            delivered={need.fulfilled}
            reserved={need.reserved}
            remaining={need.remaining}
          />
        </div>
      </div>
      <Link
        to={`/runs/find?needId=${need.needId}`}
        className={`btn-amber inline-flex min-h-11 items-center justify-center rounded-lg px-5 font-medium whitespace-nowrap no-underline ${urgent && featured ? 'pulse-urgent' : ''}`}
      >
        Claim a bundle
      </Link>
    </article>
  )
}

function MapSection() {
  const points = usePoints()
  const shelters = useShelters()
  const failed = points.error ?? shelters.error
  return (
    <section aria-labelledby="map-title" className="glass rounded-xl p-4 md:p-5">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="map-title" className="m-0 text-xl text-ice">
            Where tonight's run goes
          </h2>
          <p className="m-0 text-sm text-ice-muted">
            Tap a pin to see what a point holds or what a shelter still needs.
          </p>
        </div>
        <ul className="m-0 flex list-none flex-wrap gap-4 p-0 text-sm text-ice-muted">
          <li className="flex items-center gap-1.5">
            <span className="size-3 rounded-full bg-lantern" aria-hidden="true" /> Collection point
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-3 rounded-full bg-berry" aria-hidden="true" /> Shelter, urgent
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-3 rounded-full bg-frost" aria-hidden="true" /> Shelter
          </li>
        </ul>
      </div>
      {failed ? (
        <ErrorState
          message={friendlyMessage(failed)}
          onRetry={() => {
            void points.refetch()
            void shelters.refetch()
          }}
        />
      ) : (
        <div className="relative h-[22rem] overflow-hidden rounded-lg border border-night-border md:h-[26rem]">
          {points.data && shelters.data ? (
            <Suspense fallback={<Skeleton className="h-full w-full" />}>
              <ReliefMap points={points.data} shelters={shelters.data} />
            </Suspense>
          ) : (
            <Skeleton className="h-full w-full" />
          )}
        </div>
      )}
    </section>
  )
}

export function DashboardPage() {
  const { data, error, isPending, refetch } = useDashboard()
  const points = usePoints()

  return (
    <div className="grid gap-8 pt-2">
      <section
        aria-labelledby="page-title"
        className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-end"
      >
        <div className="flex flex-col gap-6">
          <div>
            <p className="m-0 font-hand text-3xl text-lantern">a warm thing, delivered</p>
            <h1
              id="page-title"
              className="glow-heading m-0 mt-1 text-4xl leading-[1.05] text-ice md:text-5xl"
            >
              Tonight's winter run
            </h1>
            <p className="m-0 mt-3 max-w-xl text-ice-muted">
              {data
                ? `${plural(points.data?.length ?? 3, 'collection point')} stocked, ${plural(data.kpis.urgentNeeds, 'urgent request')} from shelters. Claim a bundle and it's yours alone.`
                : 'Checking what is packed and who is waiting…'}
            </p>
          </div>

          {error ? (
            <ErrorState message={friendlyMessage(error)} onRetry={() => void refetch()} />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {isPending ? (
                <>
                  <Skeleton className="h-28" />
                  <Skeleton className="h-28" />
                  <Skeleton className="h-28" />
                </>
              ) : (
                <>
                  <KpiCard
                    tone="lantern"
                    label="Blankets"
                    value={data.kpis.unitsAvailable.BLANKET}
                    help="packed and ready"
                    icon={<Package size={18} className="text-lantern" aria-hidden="true" />}
                  />
                  <KpiCard
                    tone="frost"
                    label="Adult jackets"
                    value={data.kpis.unitsAvailable.JACKET_ADULT}
                    help="packed and ready"
                    icon={<Package size={18} className="text-frost" aria-hidden="true" />}
                  />
                  <KpiCard
                    tone="pine"
                    label="Child jackets"
                    value={data.kpis.unitsAvailable.JACKET_CHILD}
                    help="packed and ready"
                    icon={<Package size={18} className="text-pine-light" aria-hidden="true" />}
                  />
                </>
              )}
            </div>
          )}
        </div>

        <aside className="glass flex flex-col items-center gap-3 rounded-xl p-4 text-center">
          <BlanketIllustration className="h-auto w-24" />
          <dl className="m-0 grid w-full grid-cols-3 gap-1 text-xs">
            <div>
              <dt className="text-ice-muted">Still needed</dt>
              <dd className="m-0 font-display text-xl text-berry-light">
                {data?.kpis.unitsStillNeeded ?? '–'}
              </dd>
            </div>
            <div>
              <dt className="text-ice-muted">Delivered</dt>
              <dd className="m-0 font-display text-xl text-pine-light">
                {data?.kpis.unitsDelivered ?? '–'}
              </dd>
            </div>
            <div>
              <dt className="text-ice-muted">On the road</dt>
              <dd className="m-0 font-display text-xl text-frost">
                {data?.kpis.runsInProgress ?? '–'}
              </dd>
            </div>
          </dl>
        </aside>
      </section>

      <section aria-labelledby="urgent-title" className="grid gap-3">
        <h2 id="urgent-title" className="m-0 flex items-center gap-2 text-xl text-ice">
          <MapPin size={20} className="text-berry-light" aria-hidden="true" />
          Shelters waiting tonight
        </h2>
        {isPending ? (
          <Skeleton className="h-32" />
        ) : data && data.urgentNeeds.length ? (
          data.urgentNeeds
            .slice(0, 3)
            .map((n, i) => <UrgentNeedCard key={n.needId} need={n} featured={i === 0} />)
        ) : data ? (
          <p className="m-0 text-ice-muted">
            No open shelter needs right now. Coordinators can add one in Shelter needs.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="recent-title" className="glass rounded-xl p-4 md:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="recent-title" className="m-0 text-xl text-ice">
            Recent activity
          </h2>
          <Link to="/activity" className="text-sm text-frost underline">
            View all
          </Link>
        </div>
        {data ? (
          <ActivityList items={data.recentActivity} empty="Nothing has happened yet tonight." />
        ) : (
          <Skeleton className="h-24" />
        )}
      </section>

      <MapSection />
    </div>
  )
}
