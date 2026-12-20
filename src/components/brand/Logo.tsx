/** The blanket mark: three folded blankets (cream, blue, amber) tied with a rope bow. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <rect x="6" y="38" width="52" height="15" rx="5" fill="#f2a541" />
      <path d="M6 43a5 5 0 0 1 5-5h42a5 5 0 0 1 5 5z" fill="#ffc15e" />
      <path d="M8 50h48" stroke="#c47a1e" stroke-width="1.6" stroke-linecap="round" />
      <rect x="9" y="26" width="46" height="15" rx="5" fill="#4a7fd0" />
      <path d="M9 31a5 5 0 0 1 5-5h36a5 5 0 0 1 5 5z" fill="#6b9be8" />
      <path d="M11 38h42" stroke="#2f5aa0" stroke-width="1.6" stroke-linecap="round" />
      <rect x="12" y="14" width="40" height="15" rx="5" fill="#f1dcbc" />
      <path d="M12 19a5 5 0 0 1 5-5h30a5 5 0 0 1 5 5z" fill="#fff3da" />
      <path d="M14 26h36" stroke="#cdb48a" stroke-width="1.6" stroke-linecap="round" />
      <rect x="29.5" y="14" width="5" height="39" rx="1" fill="#e0a43a" />
      <rect x="31.5" y="14" width="1.6" height="39" fill="#f6c868" />
      <path
        d="M32 13C26 3 17 6 21 11c2 3 8 2 11 2zM32 13C38 3 47 6 43 11c-2 3-8 2-11 2z"
        fill="none"
        stroke="#f6c868"
        stroke-width="3"
        stroke-linejoin="round"
      />
      <circle cx="32" cy="13" r="3.4" fill="#e0a43a" />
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
