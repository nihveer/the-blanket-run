import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import type { ActivityEvent, ClaimStatus, Priority } from '../../../shared/domain/types'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { StatusChip } from '@/components/ui/StatusChip'
import { CLAIM_STATUS, PRIORITY_TONE, localTime, timeAgo } from '@/lib/format'

export function PriorityChip({ priority }: { priority: Priority }) {
  return <StatusChip tone={PRIORITY_TONE[priority]}>{priority}</StatusChip>
}

export function ClaimChip({ status }: { status: ClaimStatus }) {
  const s = CLAIM_STATUS[status]
  return <StatusChip tone={s.tone}>{s.label}</StatusChip>
}

/** Re-renders every few seconds so "Updated 12 s ago" stays honest. */
function useNow(ms = 5000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

export function UpdatedAgo({
  at,
  onRefresh,
  busy,
}: {
  at: number | undefined
  onRefresh: () => void
  busy?: boolean
}) {
  const now = useNow()
  return (
    <div className="flex items-center gap-2 text-xs text-ice-muted">
      <span role="status">{at ? `Updated ${timeAgo(at, now)}` : 'Loading…'}</span>
      <Button size="sm" variant="ghost" onClick={onRefresh} disabled={busy} aria-label="Refresh">
        <RefreshCw size={14} aria-hidden="true" className={busy ? 'animate-spin' : ''} />
        Refresh
      </Button>
    </div>
  )
}

export function PageHeader({
  title,
  kicker,
  children,
  right,
}: {
  title: string
  kicker?: string
  children?: ReactNode
  right?: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3 pt-2">
      <div className="min-w-0">
        {kicker ? <p className="m-0 font-hand text-2xl text-lantern">{kicker}</p> : null}
        <h1 id="page-title" className="glow-heading m-0 text-3xl text-ice md:text-4xl">
          {title}
        </h1>
        {children ? <p className="m-0 mt-2 max-w-2xl text-ice-muted">{children}</p> : null}
      </div>
      {right}
    </header>
  )
}

const DOT: Record<string, string> = {
  CLAIM_DELIVERED: 'bg-pine',
  CLAIM_PICKED_UP: 'bg-lantern',
  CLAIM_CREATED: 'bg-frost',
  CLAIM_REJECTED: 'bg-berry',
  CLAIM_FLAGGED: 'bg-berry',
  CLAIM_AUTO_RELEASED: 'bg-ice-muted',
  CLAIM_REDIRECTED: 'bg-frost',
}

/** A vertical timeline of activity events, newest first, in local time. */
export function ActivityList({ items, empty }: { items: ActivityEvent[]; empty?: string }) {
  if (!items.length) return <p className="m-0 text-ice-muted">{empty ?? 'Nothing yet.'}</p>
  return (
    <ol className="m-0 grid list-none gap-0 p-0">
      {items.map((e) => (
        <li key={e.eventId} className="relative border-l border-night-border pb-4 pl-5">
          <span
            aria-hidden="true"
            className={`absolute top-1.5 -left-[5px] size-2.5 rounded-full ${DOT[e.type] ?? 'bg-night-border'}`}
          />
          <p className="m-0 text-sm text-ice">{e.summary}</p>
          <p className="m-0 text-xs text-ice-muted">
            <time dateTime={e.occurredAt}>{localTime(e.occurredAt)}</time> ·{' '}
            {e.actorRole === 'SYSTEM' ? 'automatic' : e.actorName}
          </p>
        </li>
      ))}
    </ol>
  )
}

/** Confirm dialog for destructive actions, with an explicit verb on the button. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  pending,
  danger,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  pending?: boolean
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="text-ice-muted">{children}</div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={pending}>
          Keep it
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} pending={pending}>
          {pending ? 'Working…' : confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}
