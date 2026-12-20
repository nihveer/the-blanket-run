/** Decorative snowfall behind the page. Purely visual: hidden from assistive tech, no clicks. */
const FLAKES = Array.from({ length: 18 }, (_, i) => {
  const size = 8 + ((i * 7) % 12)
  return {
    left: `${(i * 37) % 100}%`,
    top: `${(i * 53) % 90}%`,
    size,
    opacity: 0.18 + ((i * 13) % 40) / 100,
    duration: `${44 + (i % 9) * 9}s`,
    delay: `-${(i * 11) % 60}s`,
  }
})

export function SnowflakeGlyph({
  size = 16,
  className = '',
}: {
  size?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9.5 3.5 12 5.5l2.5-2M9.5 20.5 12 18.5l2.5 2M3.6 10.2l3.1-.5-1.2-2.9M20.4 13.8l-3.1.5 1.2 2.9M3.6 13.8l3.1.5-1.2 2.9M20.4 10.2l-3.1-.5 1.2-2.9" />
    </svg>
  )
}

export function Snowfall() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="snowflake absolute text-ice"
          style={{
            left: f.left,
            top: f.top,
            opacity: f.opacity,
            animationDuration: f.duration,
            animationDelay: f.delay,
          }}
        >
          <SnowflakeGlyph size={f.size} />
        </span>
      ))}
    </div>
  )
}

/** Layered snow hills with a few pines: the page's footer landscape. */
export function SnowyLandscape({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 180"
      preserveAspectRatio="none"
      className={`block h-28 w-full md:h-40 ${className}`}
    >
      <path
        d="M0 90 C220 40 420 110 700 70 S1160 30 1440 80 V180 H0Z"
        fill="#9cc9e6"
        opacity=".10"
      />
      <g fill="#16263b">
        <path d="M150 92l16-46 16 46zM166 62l12-32 12 32z" />
        <path d="M1210 70l18-52 18 52zM1228 36l13-36 13 36z" />
        <path d="M1260 78l12-34 12 34z" />
      </g>
      <path
        d="M0 120 C260 80 520 140 820 105 S1240 90 1440 115 V180 H0Z"
        fill="#dceaf5"
        opacity=".18"
      />
      <path
        d="M0 150 C300 120 620 170 940 140 S1300 135 1440 148 V180 H0Z"
        fill="#eaf4fb"
        opacity=".32"
      />
      <path
        d="M0 168 C360 150 760 180 1100 162 S1380 160 1440 166 V180 H0Z"
        fill="#eaf4fb"
        opacity=".5"
      />
    </svg>
  )
}
