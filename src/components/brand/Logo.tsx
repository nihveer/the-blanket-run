/**
 * The blanket mark: a folded quilt with a turned-down hem, diamond stitching, fringe and a
 * small snowflake on the fold. Kept simple enough to read as a blanket at 24 px.
 */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <rect x="6" y="14" width="52" height="38" rx="7" fill="#f2a541" />
      <path d="M6 21a7 7 0 0 1 7-7h38a7 7 0 0 1 7 7v9H6z" fill="#ffd08a" />
      <path d="M6 30h52" stroke="#b86e14" strokeWidth="2" />
      <path
        d="M14 36l8 8 8-8 8 8 8-8 8 8M14 44l8-8 8 8 8-8 8 8 8-8"
        stroke="#b86e14"
        strokeWidth="1.6"
        strokeDasharray="2.5 2.5"
        fill="none"
      />
      <path
        d="M12 52v6M18 52v6M24 52v6M30 52v6M36 52v6M42 52v6M48 52v6M54 52v6"
        stroke="#f2a541"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M47 18v8M43.5 20l7 4M43.5 24l7-4"
        stroke="#0e1a2b"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** The large, detailed blanket used as the dashboard illustration. Floats gently. */
export function BlanketIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 58"
      role="img"
      aria-label="A folded quilted blanket with stitching, fringe and a snowflake"
      className={`float-gentle ${className}`}
    >
      <ellipse
        cx="32"
        cy="56"
        rx="22"
        ry="1.6"
        fill="#000"
        opacity=".25"
        className="float-shadow"
      />
      <rect x="6" y="10" width="52" height="38" rx="7" fill="#f2a541" />
      <path d="M6 17a7 7 0 0 1 7-7h38a7 7 0 0 1 7 7v9H6z" fill="#ffd08a" />
      <path d="M6 26h52" stroke="#b86e14" strokeWidth="1.2" />
      <path d="M10 13.5h44" stroke="#e8a64e" strokeWidth=".8" strokeDasharray="1.6 1.6" />
      <path
        d="M14 32l8 8 8-8 8 8 8-8 8 8M14 40l8-8 8 8 8-8 8 8 8-8"
        stroke="#b86e14"
        strokeWidth="1"
        strokeDasharray="1.6 1.6"
        fill="none"
      />
      <path
        d="M12 48v5M16 48v5M20 48v5M24 48v5M28 48v5M32 48v5M36 48v5M40 48v5M44 48v5M48 48v5M52 48v5"
        stroke="#f2a541"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M47 13v9M43.1 15.2l7.8 4.6M43.1 19.8l7.8-4.6"
        stroke="#0e1a2b"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** `compact` lets the name wrap onto two lines so it fits narrow spaces like the sidebar. */
export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={
        compact
          ? 'min-w-0 font-display text-[1.1rem] leading-[1.05] text-ice'
          : 'font-display text-base leading-tight whitespace-nowrap text-ice md:text-[1.35rem]'
      }
    >
      The Blanket Run
    </span>
  )
}
