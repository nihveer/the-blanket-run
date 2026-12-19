/** Lantern tile with a blanket-and-route mark, rotated slightly like a luggage tag. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className="-rotate-6 shrink-0"
    >
      <rect width="64" height="64" rx="14" fill="#f2a541" />
      <path
        d="M14 42 C 24 18, 38 50, 50 22"
        stroke="#2a1a05"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="14" cy="42" r="5" fill="#2a1a05" />
      <circle cx="50" cy="22" r="5" fill="#2a1a05" />
    </svg>
  )
}

export function Wordmark() {
  return (
    <span className="font-display text-base leading-tight whitespace-nowrap text-ice md:text-[1.35rem]">
      The Blanket Run
    </span>
  )
}
