import type { HTMLAttributes } from 'react'

export function Card({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-lg border border-night-border bg-night-raised p-4 ${className}`}
      {...rest}
    />
  )
}
