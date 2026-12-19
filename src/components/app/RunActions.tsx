import { useState } from 'react'
import { toast } from 'sonner'
import type { Claim } from '../../../shared/domain/types'
import { ConfirmDialog, PriorityChip } from '@/components/app/Common'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { friendlyMessage } from '@/lib/api/errors'
import { useRedirect, useRedirectOptions, useRunAction } from '@/lib/api/runs'
import { units } from '@/lib/format'

/**
 * The single next step for a run, by status. NEEDS_REVIEW gets the amber panel with ranked
 * redirect options and a "return" fallback; AUTO_RELEASED explains what happened.
 */
export function RunActions({
  claim,
  shelterName,
  pointName,
}: {
  claim: Claim
  shelterName?: string
  pointName?: string
}) {
  const act = useRunAction()
  const [confirm, setConfirm] = useState<'release' | 'return'>()

  const run = (action: 'pickup' | 'deliver' | 'release' | 'return', done: string) =>
    act.mutate(
      { claimId: claim.claimId, action },
      {
        onSuccess: (res) => {
          setConfirm(undefined)
          toast.success(res.alreadyProcessed ? 'Already marked delivered. Nothing changed.' : done)
        },
        onError: (err) => {
          setConfirm(undefined)
          toast.error(friendlyMessage(err))
        },
      },
    )

  const what = units(claim.quantity, claim.itemType)

  if (claim.status === 'CLAIMED') {
    return (
      <div className="flex flex-wrap gap-2">
        <Button
          pending={act.isPending}
          onClick={() =>
            run('pickup', `Picked up. Now take it to ${shelterName ?? 'the shelter'}.`)
          }
        >
          Mark picked up
        </Button>
        <Button variant="ghost" onClick={() => setConfirm('release')} disabled={act.isPending}>
          Release run
        </Button>
        <ConfirmDialog
          open={confirm === 'release'}
          title="Release this run?"
          confirmLabel="Release run"
          danger
          pending={act.isPending}
          onClose={() => setConfirm(undefined)}
          onConfirm={() => run('release', 'Run released. The bundle is back on the shelf.')}
        >
          The bundle goes back to {pointName ?? 'its collection point'} for another volunteer, and
          the shelter's need opens up again.
        </ConfirmDialog>
      </div>
    )
  }

  if (claim.status === 'PICKED_UP') {
    return (
      <Button
        pending={act.isPending}
        onClick={() =>
          run('deliver', `Delivered. ${shelterName ?? 'The shelter'} has been updated.`)
        }
      >
        Mark delivered
      </Button>
    )
  }

  if (claim.status === 'NEEDS_REVIEW') {
    return (
      <ReviewPanel
        claim={claim}
        shelterName={shelterName}
        pointName={pointName}
        what={what}
        onReturn={() => setConfirm('return')}
        returnDialog={
          <ConfirmDialog
            open={confirm === 'return'}
            title="Return the bundle?"
            confirmLabel={`Return to ${pointName ?? 'the point'}`}
            pending={act.isPending}
            onClose={() => setConfirm(undefined)}
            onConfirm={() => run('return', 'Returned. The bundle is available again.')}
          >
            Take the {what} back to {pointName ?? 'the collection point'}. It becomes available for
            any shelter that needs it.
          </ConfirmDialog>
        }
      />
    )
  }

  if (claim.status === 'AUTO_RELEASED') {
    return (
      <p className="m-0 rounded-md border border-frost/40 bg-night-deep/60 p-3 text-sm text-ice-muted">
        {shelterName ?? 'The shelter'}{' '}
        {claim.reviewReason === 'NEED_CANCELLED' ? 'cancelled' : 'reduced'} its need before you
        picked this up, so the run was released automatically and the bundle went back on the shelf.
        Nothing for you to do. Find another run any time.
      </p>
    )
  }

  return null
}

function ReviewPanel({
  claim,
  shelterName,
  pointName,
  what,
  onReturn,
  returnDialog,
}: {
  claim: Claim
  shelterName?: string
  pointName?: string
  what: string
  onReturn: () => void
  returnDialog: React.ReactNode
}) {
  const options = useRedirectOptions(claim.claimId, true)
  const redirect = useRedirect()
  const choices = (options.data?.items ?? []).filter((o) => !o.isOriginal)

  return (
    <div className="rounded-lg border-2 border-lantern/70 bg-lantern/10 p-4">
      <p className="m-0 font-display text-sm text-lantern">Plans changed mid-route</p>
      <p className="m-0 mt-1 text-ice">
        {shelterName ?? 'The shelter'} no longer needs these {what}
        {claim.reviewReason === 'NEED_CANCELLED' ? ' (the request was cancelled)' : ''}. They're
        still in your hands, so choose where they go next.
      </p>
      <p className="m-0 mt-3 text-sm text-ice-muted">Shelters that can take all of them:</p>
      {options.isPending ? (
        <Skeleton className="mt-2 h-12" />
      ) : choices.length ? (
        <ul className="m-0 mt-2 grid list-none gap-2 p-0">
          {choices.map((o) => (
            <li
              key={o.needId}
              className="flex flex-wrap items-center gap-3 rounded-md bg-night-deep/70 p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="m-0 font-medium text-ice">{o.shelterName}</p>
                <p className="m-0 flex flex-wrap items-center gap-2 text-xs text-ice-muted">
                  <PriorityChip priority={o.priority} /> needs {o.remaining}
                  {o.approxKm !== undefined ? ` · ≈ ${o.approxKm} km` : ''}
                </p>
              </div>
              <Button
                size="sm"
                pending={redirect.isPending}
                onClick={() =>
                  redirect.mutate(
                    { claimId: claim.claimId, targetNeedId: o.needId },
                    {
                      onSuccess: () =>
                        toast.success(`Redirected. Take the ${what} to ${o.shelterName}.`),
                      onError: (err) => toast.error(friendlyMessage(err)),
                    },
                  )
                }
              >
                Redirect here
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 mt-2 text-sm text-ice-muted">
          No other shelter needs all {claim.quantity} right now.
        </p>
      )}
      <div className="mt-3">
        <Button variant="secondary" size="sm" onClick={onReturn}>
          Return to {pointName ?? 'the collection point'}
        </Button>
      </div>
      {returnDialog}
    </div>
  )
}
