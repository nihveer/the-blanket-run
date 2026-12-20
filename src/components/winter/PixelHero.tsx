import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

/**
 * Dashboard banner: a pixel-art winter night (moon, ridges, pines, a lit cabin).
 * Pixels near the cursor swell and push outward, then settle back. Decorative; the effect
 * is off for reduced motion and does no work while idle or off screen.
 */
const CELL = 3
const RADIUS = 11
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const SKY = ['#060b1a', '#0a1432', '#0f1f4a', '#162c62', '#1f3a78']

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rgb = (c: string): [number, number, number] => [
  parseInt(c.slice(1, 3), 16),
  parseInt(c.slice(3, 5), 16),
  parseInt(c.slice(5, 7), 16),
]

function paint(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const r = rng(21)
  const p = (x: number, y: number, c: string, ww = 1, hh = 1) => {
    ctx.fillStyle = c
    ctx.fillRect(Math.round(x), Math.round(y), ww, hh)
  }
  const stops = SKY.map(rgb)
  for (let j = 0; j < h; j++) {
    const t = Math.min(0.9999, j / (h * 0.8)) * 4
    const k = Math.floor(t)
    const fr = t - k
    for (let i = 0; i < w; i++) {
      const th = (BAYER[(i & 3) + ((j & 3) << 2)]! + 0.5) / 16
      const s = stops[fr > th ? k + 1 : k]!
      p(i, j, `rgb(${s[0]},${s[1]},${s[2]})`)
    }
  }
  for (let s = 0; s < w / 5; s++) p(r() * w, r() * h * 0.5, r() > 0.8 ? '#e8f0ff' : '#7f98cf')

  const mx = Math.round(w * 0.8)
  const my = Math.round(h * 0.3)
  const mr = 6
  for (let a = -mr * 2; a <= mr * 2; a++) {
    for (let b = -mr * 2; b <= mr * 2; b++) {
      const d = a * a + b * b
      if (d > mr * mr * 1.3 && d <= mr * mr * 4 && BAYER[(a & 3) + ((b & 3) << 2)]! < 8) {
        p(mx + a, my + b, '#27407a')
      }
      if (d <= mr * mr) p(mx + a, my + b, d > mr * mr * 0.75 ? '#d9c98e' : '#f1e4b0')
    }
  }

  const ridge = (
    base: number,
    amp: number,
    fq: number,
    ph: number,
    col: string,
    rim: string,
    snow?: string,
    snowLine?: number,
  ) => {
    for (let i = 0; i < w; i++) {
      const y = Math.round(
        base - (Math.sin(i / fq + ph) * amp + (Math.sin(i / (fq / 2.3) + ph * 2) * amp) / 2.6),
      )
      p(i, y, col, 1, h - y)
      p(i, y, rim)
      if (snow && snowLine !== undefined && y < snowLine) {
        const depth = Math.round((snowLine - y) * 0.9)
        for (let d = 0; d < depth; d++) {
          if (d < 2 || BAYER[(i & 3) + (((y + d) & 3) << 2)]! < 12) {
            p(i, y + d, d < 2 ? '#dbe6fb' : snow)
          }
        }
      }
    }
  }
  ridge(h * 0.7, h * 0.22, 22, 1.4, '#1a2f66', '#3a5aa0', '#a9bfe8', h * 0.6)
  ridge(h * 0.84, h * 0.1, 15, 4, '#12234d', '#2b4585', '#7e97cf', h * 0.75)

  const pine = (a: number, b: number, hh: number) => {
    for (let q = 0; q < hh; q++) {
      const ww = Math.floor(q * 0.38)
      p(a - ww, b + q, '#091330', ww * 2 + 1, 1)
    }
  }
  for (let i = 0; i < w; i += 3) {
    const e = Math.min(i, w - i) / w
    const dens = e < 0.25 ? 0.9 : e < 0.4 ? 0.35 : 0.08
    if (r() < dens) {
      const hh = 4 + Math.round(r() * 7)
      pine(i, h * 0.9 - hh, hh)
    }
  }
  const gy = Math.round(h * 0.92)
  p(0, gy, '#3a5a9c', w, h - gy)
  p(0, gy, '#8fa8d8', w, 1)

  const cx = Math.round(w * 0.88)
  const cy = Math.round(h * 0.74)
  p(cx, cy, '#2a1c24', 16, 9)
  p(cx - 2, cy - 3, '#dfe9f9', 20, 3)
  p(cx, cy - 6, '#dfe9f9', 16, 3)
  p(cx + 11, cy - 10, '#2a1c24', 3, 4)
  p(cx + 3, cy + 3, '#ffc86a', 3, 3)
  p(cx + 9, cy + 3, '#ffc86a', 3, 3)
}

export function PixelHero({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = box.current
    const canvas = cv.current
    const ctx = canvas?.getContext('2d')
    if (!el || !canvas || !ctx) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0
    let h = 0
    let base: HTMLCanvasElement | undefined
    let data: Uint8ClampedArray | undefined
    let level = new Map<number, number>()
    const mouse = { x: -99, y: -99, on: false }
    let raf = 0
    let visible = true

    const draw = () => {
      if (!base || !data) return
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(base, 0, 0, w * CELL, h * CELL)
      const next = new Map<number, number>()
      const targets = new Set<number>(level.keys())
      if (mouse.on && !still) {
        for (
          let y = Math.max(0, Math.floor(mouse.y - RADIUS));
          y <= Math.min(h - 1, mouse.y + RADIUS);
          y++
        ) {
          for (
            let x = Math.max(0, Math.floor(mouse.x - RADIUS));
            x <= Math.min(w - 1, mouse.x + RADIUS);
            x++
          ) {
            targets.add(y * w + x)
          }
        }
      }
      const cells: { i: number; v: number }[] = []
      targets.forEach((i) => {
        const x = i % w
        const y = (i / w) | 0
        const d = mouse.on ? Math.hypot(x - mouse.x, y - mouse.y) : 99
        const t = d < RADIUS && !still ? Math.pow(1 - d / RADIUS, 1.6) : 0
        const cur = level.get(i) ?? 0
        const v = cur + (t - cur) * (t > cur ? 0.3 : 0.09)
        if (v > 0.02) {
          next.set(i, v)
          cells.push({ i, v })
        }
      })
      cells.sort((a, b) => a.v - b.v)
      for (const { i, v } of cells) {
        const x = i % w
        const y = (i / w) | 0
        const dx = x - mouse.x
        const dy = y - mouse.y
        const d = Math.hypot(dx, dy) || 1
        const push = v * 3.2
        const size = CELL * (1 + v * 1.1)
        const cx = (x + 0.5 + (dx / d) * push) * CELL
        const cy = (y + 0.5 + (dy / d) * push) * CELL
        const o = i * 4
        const g = v * 70
        ctx.fillStyle = `rgb(${Math.min(255, data[o]! + g)},${Math.min(255, data[o + 1]! + g)},${Math.min(255, data[o + 2]! + g * 0.9)})`
        ctx.fillRect(
          Math.round(cx - size / 2),
          Math.round(cy - size / 2),
          Math.ceil(size),
          Math.ceil(size),
        )
      }
      level = next
    }

    const loop = () => {
      draw()
      raf = level.size > 0 || mouse.on ? requestAnimationFrame(loop) : 0
    }
    const wake = () => {
      if (!raf && visible && !still) raf = requestAnimationFrame(loop)
    }

    const build = () => {
      w = Math.ceil(el.clientWidth / CELL)
      h = Math.ceil(el.clientHeight / CELL)
      canvas.width = w * CELL
      canvas.height = h * CELL
      base = document.createElement('canvas')
      base.width = w
      base.height = h
      const bctx = base.getContext('2d')
      if (!bctx) return
      paint(bctx, w, h)
      data = bctx.getImageData(0, 0, w, h).data
      level = new Map()
      draw()
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const b = el.getBoundingClientRect()
      mouse.x = ((e.clientX - b.left) / b.width) * w
      mouse.y = ((e.clientY - b.top) / b.height) * h
      mouse.on = true
      wake()
    }
    const onLeave = () => {
      mouse.on = false
      wake()
    }

    build()
    const ro = new ResizeObserver(build)
    ro.observe(el)
    const io = new IntersectionObserver((e) => {
      visible = e[0]?.isIntersecting ?? true
    })
    io.observe(el)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return (
    <div
      ref={box}
      className="relative h-52 overflow-hidden rounded-xl border-2 border-night-border md:h-60"
    >
      <canvas
        ref={cv}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full [image-rendering:pixelated]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-night-deep/90 via-night-deep/60 to-transparent" />
      <div className="pointer-events-none relative flex h-full max-w-xl flex-col justify-center gap-1 px-5 md:px-7">
        {children}
      </div>
    </div>
  )
}
