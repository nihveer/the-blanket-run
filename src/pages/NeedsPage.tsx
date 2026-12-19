import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ITEM_TYPES, PRIORITIES } from '../../shared/domain/types'
import type { ItemType, Priority } from '../../shared/domain/types'
import { PageHeader, PriorityChip, UpdatedAgo } from '@/components/app/Common'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Callout, ErrorState } from '@/components/ui/Callout'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field, SelectField } from '@/components/ui/Field'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { LoadingState, Skeleton } from '@/components/ui/Skeleton'
import { StatusChip } from '@/components/ui/StatusChip'
import { useShelters } from '@/lib/api/dashboard'
import type { NeedView } from '@/lib/api/dashboard'
import { ApiError, friendlyMessage } from '@/lib/api/errors'
import { previewNeedPatch, useCreateNeed, useNeeds, usePatchNeed } from '@/lib/api/runs'
import type { NeedPlanView } from '@/lib/api/runs'
import { useActor } from '@/lib/auth/useActor'
import { ITEM_SHORT, timeAgo, units } from '@/lib/format'

const STATUS_TONE = {
  OPEN: 'danger',
  IN_PROGRESS: 'info',
  FULFILLED: 'success',
  CANCELLED: 'neutral',
} as const
const STATUS_TEXT = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  FULFILLED: 'Fulfilled',
  CANCELLED: 'Cancelled',
}

function EditNeedDialog({ need, onClose }: { need: NeedView; onClose: () => void }) {
  const [requested, setRequested] = useState(need.requested)
  const [priority, setPriority] = useState<Priority>(need.priority)
  const [cancel, setCancel] = useState(false)
  // The latest preview answer, tagged with the input it belongs to.
  const [preview, setPreview] = useState<{ key: string; plan?: NeedPlanView; error?: string }>()
  const save = usePatchNeed()

  const changed = cancel || requested !== need.requested || priority !== need.priority
  const input = useMemo(
    () => ({
      needId: need.needId,
      expectedVersion: need.version,
      ...(cancel ? { cancel: true } : {}),
      ...(!cancel && requested !== need.requested ? { requested } : {}),
      ...(!cancel && priority !== need.priority ? { priority } : {}),
    }),
    [need, requested, priority, cancel],
  )

  // Live preview from the server's own planner, debounced 300 ms.
  const key = JSON.stringify(input)
  useEffect(() => {
    if (!changed) return
    let live = true
    const t = setTimeout(() => {
      previewNeedPatch(input)
        .then((plan) => live && setPreview({ key, plan }))
        .catch((e: unknown) => live && setPreview({ key, error: friendlyMessage(e) }))
    }, 300)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [input, key, changed])
  const current = changed && preview?.key === key ? preview : undefined
  const plan = current?.plan
  const previewError = current?.error
  const previewing = changed && !current

  function submit() {
    save.mutate(input, {
      onSuccess: (res) => {
        const n = res.plan.autoReleased.length + res.plan.flagged.length
        toast.success(n ? `Saved. ${n} affected run${n > 1 ? 's' : ''} updated.` : 'Saved.')
        onClose()
      },
      onError: (err) => {
        if (err instanceof ApiError && err.code === 'VERSION_CONFLICT') {
          toast.error('This need changed while you were editing. The latest numbers are loaded.')
          onClose()
        } else toast.error(friendlyMessage(err))
      },
    })
  }

  return (
    <Dialog open onClose={onClose} title={`Edit need · ${need.shelter?.name ?? ''}`}>
      <div className="grid gap-4">
        <p className="m-0 text-sm text-ice-muted">
          {ITEM_SHORT[need.itemType]} · {need.fulfilled} delivered, {need.reserved} on the way.
        </p>
        <fieldset disabled={cancel} className="m-0 grid gap-3 border-0 p-0 sm:grid-cols-2">
          <div className="grid gap-1">
            <span className="text-sm text-ice">Quantity requested</span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                aria-label="Decrease by one"
                onClick={() => setRequested((v) => Math.max(0, v - 1))}
              >
                −
              </Button>
              <input
                aria-label="Quantity requested"
                type="number"
                min={0}
                max={500}
                value={requested}
                onChange={(e) => setRequested(Math.max(0, Math.min(500, Number(e.target.value))))}
                className="w-20 rounded-md border border-night-border bg-night-deep px-2 py-1.5 text-center text-ice"
              />
              <Button
                variant="secondary"
                size="sm"
                aria-label="Increase by one"
                onClick={() => setRequested((v) => Math.min(500, v + 1))}
              >
                +
              </Button>
            </div>
          </div>
          <SelectField
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as Priority)}
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </SelectField>
        </fieldset>
        <label className="flex items-center gap-2 text-sm text-ice">
          <input type="checkbox" checked={cancel} onChange={(e) => setCancel(e.target.checked)} />
          Cancel this need entirely
        </label>

        <div aria-live="polite" className="rounded-md bg-night-deep/70 p-3 text-sm">
          {!changed ? (
            <p className="m-0 text-ice-muted">Change something to see exactly what will happen.</p>
          ) : previewing && !plan ? (
            <Skeleton className="h-12" />
          ) : previewError ? (
            <p className="m-0 text-danger-text">{previewError}</p>
          ) : plan ? (
            <div className="grid gap-2">
              <p className="m-0 text-ice">
                Requested {plan.before.requested} → <strong>{plan.after.requested}</strong> · still
                needed {plan.before.remaining} → <strong>{plan.after.remaining}</strong>
              </p>
              {plan.autoReleased.map((r) => (
                <p key={r.claimId} className="m-0 text-ice-muted">
                  Will auto-release: {r.volunteerName}'s run ({r.bundleLabel}, not yet picked up)
                </p>
              ))}
              {plan.flagged.map((r) => (
                <p key={r.claimId} className="m-0 text-lantern">
                  Will flag for review: {r.volunteerName}'s run ({r.bundleLabel}, in transit,
                  they'll get redirect options)
                </p>
              ))}
              {!plan.autoReleased.length && !plan.flagged.length ? (
                <p className="m-0 text-ice-muted">No runs are affected.</p>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={save.isPending}>
            Close
          </Button>
          <Button onClick={submit} disabled={!changed || !!previewError} pending={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save and notify affected runs'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

function NewNeedDialog({ onClose }: { onClose: () => void }) {
  const shelters = useShelters()
  const create = useCreateNeed()
  const [shelterId, setShelterId] = useState('')
  const [itemType, setItemType] = useState<ItemType>('BLANKET')
  const [priority, setPriority] = useState<Priority>('HIGH')
  const [requested, setRequested] = useState(10)
  const [note, setNote] = useState('')
  const sid = shelterId || shelters.data?.[0]?.shelterId || ''

  return (
    <Dialog open onClose={onClose} title="New shelter need">
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          create.mutate(
            { shelterId: sid, itemType, priority, requested, ...(note.trim() ? { note } : {}) },
            {
              onSuccess: () => {
                toast.success('Need added. Volunteers can claim runs for it now.')
                onClose()
              },
              onError: (err) => toast.error(friendlyMessage(err)),
            },
          )
        }}
      >
        <SelectField label="Shelter" value={sid} onChange={(e) => setShelterId(e.target.value)}>
          {shelters.data?.map((s) => (
            <option key={s.shelterId} value={s.shelterId}>
              {s.name}
            </option>
          ))}
        </SelectField>
        <div className="grid gap-3 sm:grid-cols-2">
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
          <SelectField
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as Priority)}
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </SelectField>
        </div>
        <Field
          label="Quantity"
          type="number"
          min={1}
          max={500}
          required
          value={requested}
          onChange={(e) => setRequested(Number(e.target.value))}
        />
        <Field
          label="Note (optional)"
          maxLength={140}
          hint="Plain text, up to 140 characters."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={create.isPending}>
            Close
          </Button>
          <Button type="submit" pending={create.isPending} disabled={!sid}>
            {create.isPending ? 'Adding…' : 'Add need'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

export function NeedsPage() {
  const q = useNeeds()
  const actor = useActor()
  const [editing, setEditing] = useState<NeedView>()
  const [creating, setCreating] = useState(false)

  const groups = useMemo(() => {
    const m = new Map<string, { name: string; area?: string; needs: NeedView[] }>()
    for (const n of q.data?.items ?? []) {
      const g = m.get(n.shelterId) ?? {
        name: n.shelter?.name ?? 'Shelter',
        area: n.shelter?.areaLabel,
        needs: [],
      }
      g.needs.push(n)
      m.set(n.shelterId, g)
    }
    return [...m.values()]
  }, [q.data])

  return (
    <section aria-labelledby="page-title">
      <PageHeader
        title="Shelter needs"
        kicker="what each shelter asked for"
        right={
          <div className="flex items-center gap-3">
            <UpdatedAgo
              at={q.dataUpdatedAt || undefined}
              busy={q.isFetching}
              onRefresh={() => void q.refetch()}
            />
            {actor.isCoordinator ? (
              <Button onClick={() => setCreating(true)}>New need</Button>
            ) : null}
          </div>
        }
      >
        Delivered, on the way and still needed, for every request. Coordinators can change a need
        and see exactly which runs it affects before saving.
      </PageHeader>

      {q.isPending ? (
        <LoadingState label="Loading needs" />
      ) : q.error ? (
        <ErrorState message={friendlyMessage(q.error)} onRetry={() => void q.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState title="No needs yet">
          {actor.isCoordinator
            ? 'Add the first one with "New need".'
            : 'Coordinators add needs as shelters ask for them.'}
        </EmptyState>
      ) : (
        <div className="grid gap-5">
          {groups.map((g) => (
            <Card key={g.name}>
              <h2 className="m-0 text-lg text-ice">{g.name}</h2>
              {g.area ? <p className="m-0 mb-3 text-sm text-ice-muted">{g.area}</p> : null}
              <ul className="m-0 grid list-none gap-3 p-0">
                {g.needs.map((n) => (
                  <li
                    key={n.needId}
                    className={`grid gap-2 rounded-md bg-night-deep/60 p-3 sm:grid-cols-[1fr_auto] sm:items-center ${n.status === 'CANCELLED' ? 'opacity-60' : ''}`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-ice">
                          {units(n.requested, n.itemType)}
                        </span>
                        <PriorityChip priority={n.priority} />
                        <StatusChip tone={STATUS_TONE[n.status]}>
                          {STATUS_TEXT[n.status]}
                        </StatusChip>
                        <span className="text-xs text-ice-muted">
                          updated {timeAgo(n.updatedAt)}
                        </span>
                      </div>
                      <div className="mt-2">
                        <ProgressBar
                          delivered={n.fulfilled}
                          reserved={n.reserved}
                          remaining={n.remaining}
                        />
                      </div>
                      {n.note ? (
                        <p className="m-0 mt-1 text-sm text-ice-muted">“{n.note}”</p>
                      ) : null}
                    </div>
                    <div className="flex gap-2">
                      {n.remaining > 0 && n.status !== 'CANCELLED' ? (
                        <Link
                          to={`/runs/find?needId=${n.needId}`}
                          className="inline-flex min-h-9 items-center rounded-md px-3 text-sm text-frost underline"
                        >
                          Find a run
                        </Link>
                      ) : null}
                      {actor.isCoordinator && n.status !== 'CANCELLED' ? (
                        <Button size="sm" variant="secondary" onClick={() => setEditing(n)}>
                          Edit need
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}

      {editing ? <EditNeedDialog need={editing} onClose={() => setEditing(undefined)} /> : null}
      {creating ? <NewNeedDialog onClose={() => setCreating(false)} /> : null}
      {!actor.isCoordinator ? null : (
        <div className="mt-6">
          <Callout title="How changes reach volunteers">
            Runs not yet picked up are released automatically. Runs already in someone's hands are
            never undone: the volunteer gets redirect options instead.
          </Callout>
        </div>
      )}
    </section>
  )
}
