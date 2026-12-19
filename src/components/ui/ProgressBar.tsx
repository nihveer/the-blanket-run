/** Stacked need bar: delivered / reserved / remaining. Always paired with a text legend. */
export function ProgressBar({
  delivered,
  reserved,
  remaining,
}: {
  delivered: number
  reserved: number
  remaining: number
}) {
  const total = Math.max(1, delivered + reserved + remaining)
  const pct = (n: number) => `${(n / total) * 100}%`
  return (
    <div>
      <div
        role="img"
        aria-label={`${delivered} delivered, ${reserved} reserved, ${remaining} still needed`}
        className="flex h-2.5 overflow-hidden rounded-full bg-night-border"
      >
        <span style={{ width: pct(delivered) }} className="bg-pine" />
        <span style={{ width: pct(reserved) }} className="bg-frost" />
        <span style={{ width: pct(remaining) }} className="bg-berry" />
      </div>
      <p className="m-0 mt-1 text-xs text-ice-muted">
        {delivered} delivered · {reserved} reserved · {remaining} still needed
      </p>
    </div>
  )
}
