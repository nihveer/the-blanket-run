import type { ReactNode } from 'react'
import { Button } from './Button'

/** Conflict (409) and other error callouts share one shape. Calm copy for non-conflict errors. */
export function Callout({
  title,
  children,
  requestId,
  onRetry,
}: {
  title: string
  children: ReactNode
  requestId?: string
  onRetry?: () => void
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border-2 border-night bg-frost-bg px-4 py-3 text-[#24384f]"
    >
      <p className="m-0 font-display text-sm text-night">{title}</p>
      <p className="m-0 mt-1 text-sm">{children}</p>
      {requestId ? <p className="m-0 mt-1 text-xs">Reference: {requestId}</p> : null}
      {onRetry ? (
        <div className="mt-2">
          <Button size="sm" variant="primary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export function ErrorState({
  message,
  requestId,
  onRetry,
}: {
  message: string
  requestId?: string
  onRetry?: () => void
}) {
  return (
    <Callout title="Something went wrong" requestId={requestId} onRetry={onRetry}>
      {message}
    </Callout>
  )
}
