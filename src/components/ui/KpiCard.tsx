import type { ReactNode } from 'react'

export type KpiTone = 'frost' | 'berry' | 'pine' | 'lantern'

const tones: Record<KpiTone, { bar: string; value: string }> = {
  frost: { bar: 'bg-frost', value: 'text-frost' },
  berry: { bar: 'bg-berry', value: 'text-berry-light' },
  pine: { bar: 'bg-pine', value: 'text-pine-light' },
  lantern: { bar: 'bg-lantern', value: 'text-lantern' },
}

/** A frosted-glass figure tile with a thin coloured accent along the top. */
export function KpiCard({
  label,
  value,
  help,
  tone,
  icon,
}: {
  label: string
  value: number | string
  help?: string
  tone: KpiTone
  icon?: ReactNode
}) {
  const t = tones[tone]
  return (
    <div className="glass relative overflow-hidden rounded-lg p-4">
      <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-0.5 opacity-80 ${t.bar}`} />
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-xs tracking-[0.12em] text-ice-muted uppercase">{label}</p>
        {icon}
      </div>
      <p className={`m-0 mt-1 font-display text-[2.1rem] leading-tight ${t.value}`}>{value}</p>
      {help ? <p className="m-0 mt-0.5 text-sm text-ice-muted">{help}</p> : null}
    </div>
  )
}
