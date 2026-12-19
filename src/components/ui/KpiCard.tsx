export type KpiTone = 'frost' | 'berry' | 'pine' | 'lantern'

const tones: Record<KpiTone, { border: string; value: string }> = {
  frost: { border: 'border-frost', value: 'text-frost' },
  berry: { border: 'border-berry', value: 'text-berry-light' },
  pine: { border: 'border-pine', value: 'text-pine-light' },
  lantern: { border: 'border-lantern', value: 'text-lantern' },
}

export function KpiCard({
  label,
  value,
  help,
  tone,
}: {
  label: string
  value: number | string
  help?: string
  tone: KpiTone
}) {
  const t = tones[tone]
  return (
    <div className={`rounded-md border-[1.5px] bg-night-raised p-3 ${t.border}`}>
      <p className="m-0 text-xs text-ice-muted">{label}</p>
      <p className={`m-0 font-display text-[1.6rem] leading-tight ${t.value}`}>{value}</p>
      {help ? <p className="m-0 mt-1 text-xs text-ice-muted">{help}</p> : null}
    </div>
  )
}
