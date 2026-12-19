import { useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/app/Common'
import { Button } from '@/components/ui/Button'
import { Callout, ErrorState } from '@/components/ui/Callout'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { SelectField } from '@/components/ui/Field'
import { LoadingState } from '@/components/ui/Skeleton'
import { friendlyMessage } from '@/lib/api/errors'
import { useOpportunities, useRaceLab } from '@/lib/api/runs'
import type { RaceLabResponse } from '@/lib/api/runs'
import { useActor } from '@/lib/auth/useActor'
import { ITEM_SHORT } from '@/lib/format'

const CONDITION_EXPRESSION = `ConditionExpression on the bundle:
  #status = :available AND #version = :readVersion
  -> TransactWriteItems cancels every write if this is false`

function ResultRows({ result }: { result: RaceLabResponse }) {
  return (
    <div>
      <p role="status" className="m-0 mb-3 text-ice">
        <strong>{result.winners} won</strong>, {result.rejected} rejected, in {result.totalMs} ms
        for {result.bundleLabel}.{' '}
        {result.winnerReleased
          ? 'The winning claim was released, so the demo data is back as it was.'
          : 'A simulated claim is still held. Release it from the Run board.'}
      </p>
      <ol className="m-0 grid list-none gap-2 p-0">
        {result.results.map((r, i) => (
          <li
            key={r.racer}
            style={{ animationDelay: `${i * 70}ms` }}
            className={`race-row flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-3 py-2 text-sm ${
              r.outcome === 'WON' ? 'bg-pine-ink text-white' : 'bg-night-raised text-ice-muted'
            }`}
          >
            <span className="min-w-20 font-medium">{r.racer}</span>
            <span className="font-display text-xs">{r.outcome === 'WON' ? 'WON' : 'REJECTED'}</span>
            {r.outcome === 'REJECTED' ? <code className="font-mono text-xs">{r.code}</code> : null}
            <span className="ml-auto text-xs">{r.latencyMs} ms</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function RaceLabPage() {
  const actor = useActor()
  const opps = useOpportunities()
  const race = useRaceLab()
  const [needId, setNeedId] = useState('')
  const [bundleId, setBundleId] = useState('')
  const [attempts, setAttempts] = useState(10)

  const options = opps.data?.items ?? []
  const need = options.find((o) => o.need.needId === needId)
  const bundles = need?.bundles ?? []

  if (!actor.isCoordinator) {
    return (
      <EmptyState title="Coordinators only">
        The Race Lab is for coordinators. Ask a coordinator to add you to the COORDINATORS group.
      </EmptyState>
    )
  }

  const fire = () =>
    race.mutate(
      { bundleId, needId, attempts },
      {
        onError: (err) => toast.error(friendlyMessage(err)),
        onSuccess: (r) => toast.success(`${r.winners} won, ${r.rejected} rejected.`),
      },
    )

  return (
    <section aria-labelledby="page-title">
      <PageHeader title="Race Lab" kicker="two people, one blanket">
        Simulates N volunteers submitting at the same instant. Each attempt is a real DynamoDB
        transaction.
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="grid content-start gap-4">
          {opps.isPending ? (
            <LoadingState label="Loading bundles and needs" />
          ) : opps.error ? (
            <ErrorState message={friendlyMessage(opps.error)} onRetry={() => void opps.refetch()} />
          ) : options.length === 0 ? (
            <p className="m-0 text-ice-muted">
              No available bundle fits an open need right now. Reset the demo data, then come back.
            </p>
          ) : (
            <form
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault()
                fire()
              }}
            >
              <SelectField
                label="Shelter need"
                value={needId}
                onChange={(e) => {
                  setNeedId(e.target.value)
                  setBundleId('')
                }}
              >
                <option value="">Choose a need…</option>
                {options.map((o) => (
                  <option key={o.need.needId} value={o.need.needId}>
                    {o.need.shelter?.name ?? 'Shelter'} · {ITEM_SHORT[o.need.itemType]} ·{' '}
                    {o.need.remaining} still needed
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Available bundle"
                value={bundleId}
                disabled={!need}
                onChange={(e) => setBundleId(e.target.value)}
              >
                <option value="">{need ? 'Choose a bundle…' : 'Pick a need first'}</option>
                {bundles.map((b) => (
                  <option key={b.bundle.bundleId} value={b.bundle.bundleId}>
                    {b.bundle.label} · {b.bundle.quantity} · {b.point?.name ?? 'collection point'}
                  </option>
                ))}
              </SelectField>
              <div className="grid gap-1">
                <label htmlFor="attempts" className="text-sm text-ice">
                  Simultaneous volunteers: <strong>{attempts}</strong>
                </label>
                <input
                  id="attempts"
                  type="range"
                  min={2}
                  max={10}
                  value={attempts}
                  onChange={(e) => setAttempts(Number(e.target.value))}
                  className="accent-lantern"
                />
              </div>
              <div>
                <Button type="submit" disabled={!needId || !bundleId} pending={race.isPending}>
                  {race.isPending ? 'Racing…' : 'Fire simultaneous claims'}
                </Button>
              </div>
            </form>
          )}
        </Card>

        <Card className="grid content-start gap-4">
          <h2 className="m-0 text-lg text-ice">How only one can win</h2>
          <p className="m-0 text-sm text-ice-muted">
            Every attempt asks DynamoDB to move the same bundle from AVAILABLE to RESERVED, together
            with the shelter&rsquo;s count and a claim record, as one all-or-nothing transaction.
            The first write to land changes the bundle, so every other attempt fails the condition
            and writes nothing.
          </p>
          <pre className="m-0 overflow-x-auto rounded-md bg-night-deep p-3 font-mono text-xs text-frost">
            {CONDITION_EXPRESSION}
          </pre>
          <p className="m-0 text-xs text-ice-muted">
            Racers are synthetic (&ldquo;Racer 1&rdquo; and so on). The winner is released straight
            afterwards and the run is logged in Activity as a simulation. Turn on &ldquo;Under the
            hood&rdquo; in the header to see the failed transaction item.
          </p>
        </Card>
      </div>

      <div className="mt-5">
        <Card>
          <h2 className="m-0 mb-3 text-lg text-ice">Result</h2>
          {race.error ? (
            <Callout title="The race could not run">{friendlyMessage(race.error)}</Callout>
          ) : race.data ? (
            <ResultRows result={race.data} />
          ) : (
            <p className="m-0 text-sm text-ice-muted">
              Pick a need and a bundle, then fire. One row turns green; the rest stay grey.
            </p>
          )}
        </Card>
      </div>
    </section>
  )
}
