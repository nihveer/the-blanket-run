import { useEffect, useRef } from 'react'

/**
 * Sign-in backdrop: a pixel-art winter camp (mountain, pines, a lit tent and a campfire).
 * Drawn at a low resolution and scaled up with crisp edges. Decorative only.
 */
const CELL = 4
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const SKY = ['#050a1c', '#09122e', '#0e1c44', '#15295a']

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hex(c: string): [number, number, number] {
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]
}

interface Layout {
  w: number
  h: number
  gy: number
  tx: number
  tw: number
  th: number
  fx: number
  stars: { x: number; y: number; ph: number }[]
  flakes: { x: number; y: number; v: number }[]
}

function drawStatic(ctx: CanvasRenderingContext2D, w: number, h: number): Layout {
  const r = rng(7)
  const p = (x: number, y: number, c: string, ww = 1, hh = 1) => {
    ctx.fillStyle = c
    ctx.fillRect(Math.round(x), Math.round(y), ww, hh)
  }
  const stops = SKY.map(hex)
  const gy = Math.round(h * 0.88)
  for (let j = 0; j < h; j++) {
    const t = Math.min(0.9999, j / (h * 0.85)) * 3
    const k = Math.floor(t)
    const fr = t - k
    for (let i = 0; i < w; i++) {
      const th = (BAYER[(i & 3) + ((j & 3) << 2)]! + 0.5) / 16
      const s = stops[fr > th ? k + 1 : k]!
      p(i, j, `rgb(${s[0]},${s[1]},${s[2]})`)
    }
  }

  // Mountain with a snowy cap, plus a lower ridge behind it.
  const cx = Math.round(w * 0.64)
  const peak = Math.round(h * 0.5)
  for (let i = 0; i < w; i++) {
    const d = Math.abs(i - cx)
    const jag = Math.round(Math.sin(i / 3.1) * 1.5 + Math.sin(i / 7) * 2)
    const y = Math.round(gy - 6 - Math.max(0, gy - 6 - peak - d * 0.62) + jag)
    p(i, y, '#1f356b', 1, gy - y)
    p(i, y, '#3a5aa0')
    const cap = peak + Math.round(h * 0.16)
    for (let q = 0; q < Math.max(0, cap - y); q++) {
      if (q < 2 || BAYER[(i & 3) + (((y + q) & 3) << 2)]! < 11) {
        p(i, y + q, i < cx ? '#dbe6fb' : '#9fb4e0')
      }
    }
  }
  for (let i = 0; i < w * 0.3; i++) {
    const y = Math.round(gy - 4 - Math.sin(i / 5 + 1) * 3 - 8)
    p(i, y, '#142650', 1, gy - y)
  }

  // Pine silhouettes: dense at the edges, sparse in the middle.
  const pine = (a: number, b: number, hh: number, c: string) => {
    for (let q = 0; q < hh; q++) {
      const ww = Math.floor(q * 0.38)
      p(a - ww, b + q, c, ww * 2 + 1, 1)
    }
  }
  for (let i = 0; i < w; i += 3) {
    const e = Math.min(i, w - i) / w
    const dens = e < 0.22 ? 0.85 : e < 0.4 ? 0.4 : 0.15
    if (r() < dens) {
      const hh = 7 + Math.round(r() * 9)
      pine(i, gy - hh + 1, hh, '#0a1330')
    }
  }

  // A tall snowy pine on the right.
  const px = Math.round(w * 0.95)
  const ph = Math.round(h * 0.36)
  for (let q = 0; q < ph; q++) {
    const ww = Math.floor(q * 0.3) + 1
    p(px - ww, gy - ph + q, '#13264f', ww * 2 + 1, 1)
    if (q % 4 < 2) p(px - ww, gy - ph + q, '#dfe9fb', Math.max(1, Math.floor(ww * 0.6)), 1)
  }
  p(px - 1, gy - 2, '#2a1c24', 3, 3)

  // Snowy ground with a soft gradient.
  for (let j = gy; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const t = (j - gy) / Math.max(1, h - gy)
      const th = (BAYER[(i & 3) + ((j & 3) << 2)]! + 0.5) / 16
      p(i, j, t > th ? '#1a2c5a' : '#2c4682')
    }
  }
  for (let i = 0; i < w; i++) p(i, gy, '#7f9bd0')

  // Tent, lit from inside.
  const tw = Math.max(26, Math.round(w * 0.12))
  const th = Math.round(tw * 0.72)
  const tx = Math.round(w * 0.8)
  for (let q = 0; q < th; q++) {
    const half = Math.round((q / th) * (tw / 2))
    p(tx - half, gy - th + q, q < 2 ? '#a66f7e' : '#7c5668', half * 2 + 1, 1)
  }
  for (let q = Math.round(th * 0.25); q < th; q++) {
    const half = Math.round(((q - th * 0.25) / (th * 0.75)) * (tw * 0.3))
    p(tx - half - 2, gy - th + q, '#ffb347', half * 2 + 1, 1)
    if (q > th * 0.5) p(tx - half, gy - th + q, '#ffd98a', Math.max(1, half), 1)
  }
  p(tx - 3, gy - Math.round(th * 0.4), '#2a1c24', 3, Math.round(th * 0.4))
  p(tx - tw / 2, gy - 1, '#5a3a4a', tw, 2)

  // Campfire glow on the snow.
  const fx = tx - Math.round(tw * 0.95)
  for (let a = -16; a <= 16; a++) {
    for (let b = -3; b <= 4; b++) {
      const d = (a * a) / 256 + (b * b) / 12
      if (d < 1 && BAYER[(a & 3) + ((b & 3) << 2)]! < 15 * (1 - d)) p(fx + a, gy + 2 + b, '#a8541e')
    }
  }
  p(fx - 4, gy + 3, '#4a2c1c', 9, 2)
  p(fx - 3, gy + 2, '#6b3f22', 7, 1)

  return {
    w,
    h,
    gy,
    tx,
    tw,
    th,
    fx,
    stars: Array.from({ length: Math.round(w / 4) }, () => ({
      x: Math.floor(r() * w),
      y: Math.floor(r() * h * 0.5),
      ph: r() * 6,
    })),
    flakes: Array.from({ length: 36 }, () => ({
      x: r() * w,
      y: r() * h,
      v: 0.02 + r() * 0.04,
    })),
  }
}

export function PixelCamp() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let layout: Layout | undefined
    let base: HTMLCanvasElement | undefined
    let raf = 0
    let last = 0

    const build = () => {
      const w = Math.ceil(window.innerWidth / CELL)
      const h = Math.ceil(window.innerHeight / CELL)
      canvas.width = w
      canvas.height = h
      base = document.createElement('canvas')
      base.width = w
      base.height = h
      const bctx = base.getContext('2d')
      if (bctx) layout = drawStatic(bctx, w, h)
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!layout || !base || now - last < 90) return
      last = now
      const L = layout
      ctx.drawImage(base, 0, 0)
      const t = now / 1000
      const px = (x: number, y: number, c: string, ww = 1, hh = 1) => {
        ctx.fillStyle = c
        ctx.fillRect(Math.round(x), Math.round(y), ww, hh)
      }
      for (const s of L.stars) {
        const tw = Math.sin(t * 1.4 + s.ph)
        px(s.x, s.y, tw > 0.2 ? '#e8f0ff' : '#6f88c4')
        if (tw > 0.85) {
          px(s.x - 1, s.y, '#5c76b0')
          px(s.x + 1, s.y, '#5c76b0')
          px(s.x, s.y - 1, '#5c76b0')
          px(s.x, s.y + 1, '#5c76b0')
        }
      }
      // Fire: flickering flame columns and a few rising sparks.
      for (let c = -2; c <= 2; c++) {
        const hh = 4 + Math.round(Math.sin(t * 9 + c * 1.7) * 1.5 + 2 - Math.abs(c))
        px(L.fx + c, L.gy + 2 - hh, '#ff7a1f', 1, hh)
        px(L.fx + c, L.gy + 2 - Math.round(hh * 0.6), '#ffb347', 1, Math.round(hh * 0.6))
        if (Math.abs(c) < 2) px(L.fx + c, L.gy + 2 - Math.round(hh * 0.3), '#ffe08a')
      }
      for (let i = 0; i < 5; i++) {
        const age = (t * 0.8 + i * 0.37) % 1.8
        px(L.fx + Math.sin(i * 2.3 + t) * 3, L.gy - 4 - age * 9, age < 1.2 ? '#ffb347' : '#8a5a3a')
      }
      for (const f of L.flakes) {
        f.y += f.v
        f.x += Math.sin(f.y / 5) * 0.03
        if (f.y > L.h) {
          f.y = -1
          f.x = Math.random() * L.w
        }
        px(f.x, f.y, 'rgba(225,238,255,.75)')
      }
      if (still) cancelAnimationFrame(raf)
    }

    build()
    raf = requestAnimationFrame(frame)
    window.addEventListener('resize', build)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', build)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full [image-rendering:pixelated]"
    />
  )
}
