import { useState } from 'react'
import { MoreHorizontal, Snowflake } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { LogoMark, Wordmark } from '@/components/brand/Logo'
import { useActor } from '@/lib/auth/useActor'
import { NAV_ITEMS } from './nav'
import type { NavItem } from './nav'

const linkBase =
  'flex items-center gap-3 rounded-md px-3 py-2 text-[0.95rem] text-ice-muted hover:bg-night-raised hover:text-ice'
const linkActive = 'bg-night-raised !text-ice border-l-4 border-lantern'

function SideLink({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `${linkBase} ${isActive ? linkActive : 'border-l-4 border-transparent'}`
      }
    >
      <Icon size={18} aria-hidden="true" />
      {item.label}
    </NavLink>
  )
}

function TabLink({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `flex flex-1 flex-col items-center gap-0.5 py-2 text-xs ${isActive ? 'text-lantern' : 'text-ice-muted'}`
      }
    >
      <Icon size={20} aria-hidden="true" />
      {item.label}
    </NavLink>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      <Wordmark />
    </div>
  )
}

export function AppShell() {
  const actor = useActor()
  const [moreOpen, setMoreOpen] = useState(false)
  const items = NAV_ITEMS.filter((i) => !i.coordinatorOnly || actor.isCoordinator)
  const primary = items.filter((i) => i.primary)
  const more = items.filter((i) => !i.primary)

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-lantern focus:px-3 focus:py-2 focus:text-lantern-ink"
      >
        Skip to content
      </a>

      <aside className="hidden border-r border-night-border bg-night-deep p-4 md:flex md:flex-col md:gap-6">
        <Brand />
        <nav aria-label="Main" className="grid gap-1">
          {items.map((item) => (
            <SideLink key={item.to} item={item} />
          ))}
        </nav>
        <div className="mt-auto text-sm text-ice-muted">
          <p className="m-0 text-ice">{actor.name}</p>
          <p className="m-0">{actor.isCoordinator ? 'Coordinator' : 'Volunteer'}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col pb-16 md:pb-0">
        <div role="note" className="bg-frost-soft px-4 py-1.5 text-center text-xs text-night">
          Demo data: all organisations and people are fictional.
        </div>

        <header className="flex items-center gap-3 px-4 py-3 md:px-6">
          <div className="md:hidden">
            <Brand />
          </div>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-frost-soft px-3 py-1 text-xs whitespace-nowrap text-night">
            <Snowflake size={14} aria-hidden="true" />
            Tonight · 9°C (demo)
          </span>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 pb-8 md:px-6">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-night-border bg-night-deep md:hidden"
      >
        {primary.map((item) => (
          <TabLink key={item.to} item={item} />
        ))}
        <button
          type="button"
          aria-expanded={moreOpen}
          aria-controls="more-menu"
          onClick={() => setMoreOpen((v) => !v)}
          className="flex flex-1 flex-col items-center gap-0.5 py-2 text-xs text-ice-muted"
        >
          <MoreHorizontal size={20} aria-hidden="true" />
          More
        </button>
      </nav>

      {moreOpen ? (
        <div
          id="more-menu"
          className="fixed inset-x-0 bottom-14 z-30 grid gap-1 border-t border-night-border bg-night-raised p-3 md:hidden"
        >
          {more.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMoreOpen(false)}
              className="rounded-md px-3 py-2 text-ice hover:bg-night-border"
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      ) : null}
    </div>
  )
}
