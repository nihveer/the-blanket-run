import type { ReactNode } from 'react'

export type StampTone = 'claimed' | 'transit' | 'delivered' | 'review'

const stampTones: Record<StampTone, string> = {
  claimed: 'border-stamp text-stamp',
  transit: 'border-transit-ink text-transit-ink',
  delivered: 'border-pine-ink text-pine-ink',
  review: 'border-berry-ink text-berry-ink',
}

/** Rubber stamp. Always accompanied by a status chip or text elsewhere on the card. */
export function Stamp({ tone, children }: { tone: StampTone; children: ReactNode }) {
  return (
    <span
      className={`stamp absolute right-3.5 bottom-4 -rotate-12 rounded-sm border-[3px] px-2.5 py-0.5 font-display text-[0.8rem] ${stampTones[tone]}`}
    >
      {children}
    </span>
  )
}

/** Kraft-paper luggage tag for a claimable or claimed bundle. */
export function BundleTag({
  code,
  note,
  urgent = false,
  meta,
  action,
  stamp,
  tilt,
  children,
}: {
  code: string
  note?: string
  urgent?: boolean
  meta: string
  action?: ReactNode
  stamp?: { tone: StampTone; label: string }
  tilt?: 'l' | 'r'
  children?: ReactNode
}) {
  return (
    <article
      className={`relative rounded-[10px_10px_10px_34px] border-2 border-dashed border-kraft-border bg-kraft py-3.5 pr-3.5 pl-6 text-kraft-ink ${tilt === 'l' ? 'tilt-l' : tilt === 'r' ? 'tilt-r' : ''}`}
    >
      <span aria-hidden="true" className="absolute top-3 left-3 size-3.5 rounded-full bg-night" />
      {note ? (
        <p
          className={`m-0 ml-5 font-hand text-xl ${urgent ? 'text-berry-ink' : 'text-kraft-muted'}`}
        >
          {note}
        </p>
      ) : null}
      <p className="m-0 font-display text-lg">{code}</p>
      <p className="m-0 mb-3 text-[0.8rem] text-kraft-muted">{meta}</p>
      {children}
      {action}
      {stamp ? <Stamp tone={stamp.tone}>{stamp.label}</Stamp> : null}
    </article>
  )
}
