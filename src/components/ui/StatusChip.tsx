import type { ReactNode } from 'react'

export type ChipTone = 'info' | 'warn' | 'success' | 'danger' | 'neutral'

const tones: Record<ChipTone, string> = {
  info: 'bg-frost-soft text-night',
  warn: 'bg-lantern text-lantern-ink',
  success: 'bg-pine-light text-night',
  danger: 'bg-berry-light text-night',
  neutral: 'bg-night-border text-ice',
}

/** Status is always text (plus an optional icon), never colour alone. */
export function StatusChip({
  tone = 'neutral',
  icon,
  children,
}: {
  tone?: ChipTone
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}
    >
      {icon}
      {children}
    </span>
  )
}
