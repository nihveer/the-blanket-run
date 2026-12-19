import { useEffect, useRef, useState } from 'react'

/**
 * Stacked need bar: delivered / reserved / remaining. Always paired with a text legend.
 * The fill grows in the first time the bar scrolls into view.
 */
export function ProgressBar({
  delivered,
  reserved,
  remaining,
}: {
  delivered: number
  reserved: number
  remaining: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShown(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true)
          io.disconnect()
        }
      },
      { threshold: 0.4 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const total = Math.max(1, delivered + reserved + remaining)
  const pct = (n: number) => (shown ? `${(n / total) * 100}%` : '0%')
  return (
    <div ref={ref}>
      <div
        role="img"
        aria-label={`${delivered} delivered, ${reserved} reserved, ${remaining} still needed`}
        className="flex h-2.5 overflow-hidden rounded-full bg-night-border/70"
      >
        <span style={{ width: pct(delivered) }} className="progress-fill bg-pine" />
        <span style={{ width: pct(reserved) }} className="progress-fill bg-frost" />
        <span style={{ width: pct(remaining) }} className="progress-fill bg-berry" />
      </div>
      <p className="m-0 mt-1 text-xs text-ice-muted">
        {delivered} delivered · {reserved} reserved · {remaining} still needed
      </p>
    </div>
  )
}
