import { useState } from 'react'
import { toast } from 'sonner'
import { ITEM_TYPES } from '../../shared/domain/types'
import type { Bundle, BundleStatus, ItemType } from '../../shared/domain/types'
import { ConfirmDialog, PageHeader, UpdatedAgo } from '@/components/app/Common'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorState } from '@/components/ui/Callout'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field, SelectField } from '@/components/ui/Field'
import { LoadingState } from '@/components/ui/Skeleton'
import { StatusChip } from '@/components/ui/StatusChip'
import { usePoints } from '@/lib/api/dashboard'
import { friendlyMessage } from '@/lib/api/errors'
import { useCreateBundle, usePointBundles, useRetireBundle } from '@/lib/api/runs'
import { useActor } from '@/lib/auth/useActor'
import { ITEM_SHORT, units } from '@/lib/format'

const BUNDLE_CHIP: Record<
  BundleStatus,
  { label: string; tone: 'success' | 'info' | 'warn' | 'neutral' }
> = {
  AVAILABLE: { label: 'Available', tone: 'success' },
  RESERVED: { label: 'Reserved', tone: 'info' },
  IN_TRANSIT: { label: 'In transit', tone: 'warn' },
  DELIVERED: { label: 'Delivered', tone: 'neutral' },
  RETIRED: { label: 'Retired', tone: 'neutral' },
}

function AddBundleDialog({ pointId, onClose }: { pointId: string; onClose: () => void }) {
  const create = useCreateBundle()
  const [itemType, setItemType] = useState<ItemType>('BLANKET')
  const [quantity, setQuantity] = useState(5)
  return (
    <Dialog open onClose={onClose} title="Add a bundle">
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          create.mutate(
            { pointId, itemType, quantity },
            {
              onSuccess: (r) => {
                toast.success(`${r.bundle.label} packed and ready to claim.`)
                onClose()
              },
              onError: (err) => toast.error(friendlyMessage(err)),
            },
          )
        }}
      >
        <SelectField
          label="Item"
          value={itemType}
          onChange={(e) => setItemType(e.target.value as ItemType)}
        >
          {ITEM_TYPES.map((t) => (
            <option key={t} value={t}>
              {ITEM_SHORT[t]}
            </option>
          ))}
        </SelectField>
        <Field
          label="Quantity in the bundle"
          type="number"
          min={1}
          max={20}
          required
          hint="A bundle is claimed whole, so keep it to what one volunteer can carry (1–20)."
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={create.isPending}>
            Close
          </Button>
          <Button type="submit" pending={create.isPending}>
            {create.isPending ? 'Adding…' : 'Add bundle'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

export function InventoryPage() {
  const points = usePoints()
  const actor = useActor()
  const [picked, setPicked] = useState<string>()
  const pointId = picked ?? points.data?.[0]?.pointId
  const bundles = usePointBundles(pointId)
  const retire = useRetireBundle()
  const [adding, setAdding] = useState(false)
  const [retiring, setRetiring] = useState<Bundle>()

  const list = bundles.data?.items ?? []
  const sum = (status: BundleStatus) =>
    ITEM_TYPES.map((t) => ({
      t,
      n: list
        .filter((b) => b.itemType === t && b.status === status)
        .reduce((s, b) => s + b.quantity, 0),
    }))

  return (
    <section aria-labelledby="page-title">
      <PageHeader
        title="Inventory"
        kicker="packed, tagged, waiting"
        right={
          <UpdatedAgo
            at={bundles.dataUpdatedAt || undefined}
            busy={bundles.isFetching}
            onRefresh={() => void bundles.refetch()}
          />
        }
      >
        What each collection point holds, bundle by bundle.
      </PageHeader>

      {points.isPending ? (
        <LoadingState label="Loading collection points" />
      ) : points.error ? (
        <ErrorState message={friendlyMessage(points.error)} onRetry={() => void points.refetch()} />
      ) : !points.data.length ? (
        <EmptyState title="No collection points yet">
          A coordinator can load the demo data from Reset demo.
        </EmptyState>
      ) : (
        <>
          <div className="mb-5 md:hidden">
            <SelectField
              label="Collection point"
              value={pointId}
              onChange={(e) => setPicked(e.target.value)}
            >
              {points.data.map((p) => (
                <option key={p.pointId} value={p.pointId}>
                  {p.name}
                </option>
              ))}
            </SelectField>
          </div>
          <div className="mb-5 hidden gap-3 md:grid md:grid-cols-3">
            {points.data.map((p) => (
              <button
                key={p.pointId}
                type="button"
                aria-pressed={p.pointId === pointId}
                onClick={() => setPicked(p.pointId)}
                className={`glass rounded-lg p-4 text-left transition ${p.pointId === pointId ? 'ring-2 ring-lantern' : 'hover:-translate-y-0.5'}`}
              >
                <p className="m-0 font-medium text-ice">{p.name}</p>
                <p className="m-0 text-xs text-ice-muted">{p.areaLabel}</p>
                <p className="m-0 mt-2 text-sm text-lantern">
                  {ITEM_TYPES.filter((t) => p.availableUnits[t] > 0)
                    .map((t) => units(p.availableUnits[t], t))
                    .join(' · ') || 'Nothing available'}
                </p>
              </button>
            ))}
          </div>

          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-4 text-sm">
                {(['AVAILABLE', 'RESERVED', 'IN_TRANSIT'] as const).map((s) => (
                  <div key={s}>
                    <p className="m-0 text-xs tracking-wider text-ice-muted uppercase">
                      {BUNDLE_CHIP[s].label}
                    </p>
                    <p className="m-0 text-ice">
                      {sum(s)
                        .filter((x) => x.n)
                        .map((x) => units(x.n, x.t))
                        .join(' · ') || '–'}
                    </p>
                  </div>
                ))}
              </div>
              {actor.isCoordinator && pointId ? (
                <Button onClick={() => setAdding(true)}>Add bundle</Button>
              ) : null}
            </div>

            {bundles.isPending ? (
              <LoadingState label="Loading bundles" />
            ) : bundles.error ? (
              <ErrorState
                message={friendlyMessage(bundles.error)}
                onRetry={() => void bundles.refetch()}
              />
            ) : !list.length ? (
              <p className="m-0 text-ice-muted">No bundles at this point yet.</p>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
                {list.map((b) => (
                  <li
                    key={b.bundleId}
                    className="flex items-center gap-3 rounded-md bg-night-deep/60 p-3"
                  >
                    <span
                      className={`font-display text-lg ${b.status === 'RETIRED' ? 'text-ice-muted line-through' : 'text-ice'}`}
                    >
                      {b.label}
                    </span>
                    <span className="min-w-0 flex-1 text-sm text-ice-muted">
                      {units(b.quantity, b.itemType)}
                    </span>
                    <StatusChip tone={BUNDLE_CHIP[b.status].tone}>
                      {BUNDLE_CHIP[b.status].label}
                    </StatusChip>
                    {actor.isCoordinator && b.status === 'AVAILABLE' ? (
                      <Button size="sm" variant="ghost" onClick={() => setRetiring(b)}>
                        Retire
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      {adding && pointId ? (
        <AddBundleDialog pointId={pointId} onClose={() => setAdding(false)} />
      ) : null}
      <ConfirmDialog
        open={!!retiring}
        title={`Retire ${retiring?.label ?? ''}?`}
        confirmLabel="Retire bundle"
        danger
        pending={retire.isPending}
        onClose={() => setRetiring(undefined)}
        onConfirm={() =>
          retiring &&
          retire.mutate(
            { bundleId: retiring.bundleId, expectedVersion: retiring.version },
            {
              onSuccess: () => {
                toast.success(`${retiring.label} retired.`)
                setRetiring(undefined)
              },
              onError: (err) => {
                toast.error(friendlyMessage(err))
                setRetiring(undefined)
              },
            },
          )
        }
      >
        It will no longer be offered to volunteers. Use this for damaged or mislabelled bundles.
      </ConfirmDialog>
    </section>
  )
}
