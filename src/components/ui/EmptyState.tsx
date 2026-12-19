import type { ReactNode } from 'react'

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="rounded-lg border-[1.5px] border-dashed border-night-border p-8 text-center">
      <h2 className="m-0 text-lg text-ice">{title}</h2>
      {children ? <p className="mx-auto mt-2 max-w-md text-ice-muted">{children}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}
