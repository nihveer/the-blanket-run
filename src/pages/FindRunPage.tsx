import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ITEM_TYPES, PRIORITIES, PRIORITY_RANK } from '../../shared/domain/types'
import type { ItemType, Priority } from '../../shared/domain/types'
import { BundleTag } from '@/components/brand/BundleTag'
import { PageHeader, PriorityChip, UpdatedAgo } from '@/components/app/Common'
import { Button } from '@/components/ui/Button'
import { Callout, ErrorState } from '@/components/ui/Callout'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { LoadingState } from '@/components/ui/Skeleton'
import { ApiError, friendlyMessage } from '@/lib/api/errors'
import { useClaim, useOpportunities } from '@/lib/api/runs'
import type { Opportunity } from '@/lib/api/runs'
import { ITEM_SHORT, units } from '@/lib/format'

interface RunOption {
  key: string
  need: Opportunity['need']
  bundle: Opportunity['bundles'][number]['bundle']
  point?: Opportunity['bundles'][number]['point']
  approxKm?: number
}

const NOTE: Record<Priority, string> = {
  URGENT: 'needed tonight',
  HIGH: 'soon, please',
  NORMAL: 'when you can',
}

function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
  text,
}: {
  label: string
  options: readonly T[]
  value: T | undefined
  onChange: (v: T | undefined) => void
  text: (v: T) => string
}) {
  return (
    <fieldset className="m-0 flex flex-wrap items-center gap-2 border-0 p-0">
      <legend className="sr-only">{label}</legend>
      {[undefined, ...options].map((o) => {
        const active = o === value
        return (
          <button
            key={o ?? 'all'}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o)}
            className={`min-h-9 rounded-full border px-3 text-sm transition ${active ? 'border-lantern bg-lantern text-lantern-ink' : 'border-night-border bg-night-raised/60 text-ice-muted hover:text-ice'}`}
          >
            {o ? text(o) : `All ${label.toLowerCase()}`}
          </button>
        )
      })}
    </fieldset>
  )
}

export function FindRunPage() {
  const [params, setParams] = useSearchParams()
  const focusNeed = params.get('needId') ?? undefined
  const [itemType, setItemType] = useState<ItemType>()
  const [priority, setPriority] = useState<Priority>()
  const q = useOpportunities(itemType)
  const claim = useClaim()
  const navigate = useNavigate()

  const [selected, setSelected] = useState<RunOption>()
  const [idemKey, setIdemKey] = useState('')
  const [conflict, setConflict] = useState<{ key: string; message: string }>()

  const options = useMemo<RunOption[]>(() => {
    const out: RunOption[] = []
    for (const o of q.data?.items ?? []) {
      if (priority && o.need.priority !== priority) continue
      if (focusNeed && o.need.needId !== focusNeed) continue
      for (const b of o.bundles) {
        out.push({
          key: `${b.bundle.bundleId}:${o.need.needId}`,
          need: o.need,
          bundle: b.bundle,
          point: b.point,
          approxKm: b.approxKm,
        })
      }
    }
    return out.sort(
      (a, b) =>
        PRIORITY_RANK[a.need.priority] - PRIORITY_RANK[b.need.priority] ||
        (a.approxKm ?? 99) - (b.approxKm ?? 99),
    )
  }, [q.data, priority, focusNeed])

  const focusName = q.data?.items.find((o) => o.need.needId === focusNeed)?.need.shelter?.name

  function openClaim(o: RunOption) {
    // Generated when the dialog opens and reused for any retry: a double-click can't double-claim.
    setIdemKey(crypto.randomUUID())
    setConflict(undefined)
    setSelected(o)
  }

  function confirmClaim() {
    if (!selected) return
    const target = selected
    claim.mutate(
      { bundleId: target.bundle.bundleId, needId: target.need.needId, idempotencyKey: idemKey },
      {
        onSuccess: (res) => {
          setSelected(undefined)
          toast.success(`Run claimed. Head to ${target.point?.name ?? 'the collection point'}.`)
          void navigate(`/runs/${res.claim.claimId}`)
        },
        onError: (err) => {
          setSelected(undefined)
          if (err instanceof ApiError && err.isConflict) {
            setConflict({ key: target.key, message: err.message })
            void q.refetch()
          } else {
            toast.error(friendlyMessage(err))
          }
        },
      },
    )
  }

  return (
    <section aria-labelledby="page-title">
      <PageHeader
        title="Find a run"
        kicker="pick a bundle, warm a bed"
        right={
          <UpdatedAgo
            at={q.dataUpdatedAt || undefined}
            busy={q.isFetching}
            onRefresh={() => void q.refetch()}
          />
        }
      >
        Bundles that fit a shelter's open need, most urgent first, then nearest. Claiming one
        reserves it for you alone.
      </PageHeader>

      <div className="mb-5 grid gap-3">
        <Chips
          label="Items"
          options={ITEM_TYPES}
          value={itemType}
          onChange={setItemType}
          text={(t) => ITEM_SHORT[t]}
        />
        <Chips
          label="Priorities"
          options={PRIORITIES}
          value={priority}
          onChange={setPriority}
          text={(p) => p.charAt(0) + p.slice(1).toLowerCase()}
        />
        {focusNeed ? (
          <p className="m-0 flex items-center gap-2 text-sm text-ice-muted">
            Showing runs for {focusName ?? 'one shelter need'}.
            <button type="button" className="text-frost underline" onClick={() => setParams({})}>
              Show all
            </button>
          </p>
        ) : null}
      </div>

      {conflict && !options.some((o) => o.key === conflict.key) ? (
        <div className="mb-4">
          <Callout title="Someone else got there first">{conflict.message} ✓</Callout>
        </div>
      ) : null}

      {q.isPending ? (
        <LoadingState label="Finding runs" />
      ) : q.error ? (
        <ErrorState message={friendlyMessage(q.error)} onRetry={() => void q.refetch()} />
      ) : options.length === 0 ? (
        <EmptyState title="No runs to claim right now">
          Every open shelter need is covered, or nothing packed fits it yet. Coordinators can add
          bundles in Inventory or needs in Shelter needs.
        </EmptyState>
      ) : (
        <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 xl:grid-cols-3">
          {options.map((o, i) => (
            <li key={o.key} className="run-card">
              <BundleTag
                code={o.bundle.label}
                note={NOTE[o.need.priority]}
                urgent={o.need.priority === 'URGENT'}
                tilt={i % 2 ? 'r' : 'l'}
                meta={`${units(o.bundle.quantity, o.bundle.itemType)} · ${o.point?.name ?? 'Collection point'} → ${o.need.shelter?.name ?? 'Shelter'}${o.approxKm !== undefined ? ` · ≈ ${o.approxKm} km` : ''}`}
                action={
                  <Button className="mt-3 w-full" onClick={() => openClaim(o)}>
                    Claim this run
                  </Button>
                }
              >
                <div className="mb-2">
                  <PriorityChip priority={o.need.priority} />
                </div>
                <div className="[&_p]:!text-kraft-muted">
                  <ProgressBar
                    delivered={o.need.fulfilled}
                    reserved={o.need.reserved}
                    remaining={o.need.remaining}
                  />
                </div>
                {conflict?.key === o.key ? (
                  <div className="mt-3">
                    <Callout title="Too slow, by a moment">{conflict.message}</Callout>
                  </div>
                ) : null}
              </BundleTag>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={!!selected}
        onClose={() => !claim.isPending && setSelected(undefined)}
        title={`Claim ${selected?.bundle.label ?? ''}`}
      >
        {selected ? (
          <div className="grid gap-3">
            <p className="m-0">
              Pick up <strong>{units(selected.bundle.quantity, selected.bundle.itemType)}</strong>{' '}
              at <strong>{selected.point?.name}</strong> and deliver them to{' '}
              <strong>{selected.need.shelter?.name}</strong>
              {selected.approxKm !== undefined ? ` (≈ ${selected.approxKm} km)` : ''}.
            </p>
            <p className="m-0 text-sm text-ice-muted">
              You're committing to pick up and deliver this bundle. If plans change before pickup,
              you can release it from My runs.
            </p>
            <div className="mt-2 flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => setSelected(undefined)}
                disabled={claim.isPending}
              >
                Not now
              </Button>
              <Button onClick={confirmClaim} pending={claim.isPending}>
                {claim.isPending ? 'Claiming…' : 'Claim this run'}
              </Button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </section>
  )
}
