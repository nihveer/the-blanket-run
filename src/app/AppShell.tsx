import { useState } from 'react'
import { signOut } from 'aws-amplify/auth'
import { LogOut, MoreHorizontal, Snowflake } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { LogoMark, Wordmark } from '@/components/brand/Logo'
import { TracePanel, TraceToggle } from '@/components/app/TracePanel'
import { Button } from '@/components/ui/Button'
import { Snowfall, SnowyLandscape } from '@/components/winter/Snowfall'
import { useHealth } from '@/lib/api/system'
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

/** Tiny live proof that the browser, API Gateway, Lambda and DynamoDB are all connected. */
function ConnectionStatus() {
  const { data, isError, isPending } = useHealth()
  const text = isPending
    ? 'Checking AWS connection…'
    : isError || !data?.tableReachable
      ? 'AWS backend unreachable'
      : `AWS connected · ${data.region}`
  return (
    <p role="status" className="m-0 text-xs">
      {text}
    </p>
  )
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <LogoMark size={compact ? 38 : 40} />
      <Wordmark compact={compact} />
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
    <div className="relative min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <Snowfall />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-lantern focus:px-3 focus:py-2 focus:text-lantern-ink"
      >
        Skip to content
      </a>

      <aside className="relative z-10 hidden border-r border-night-border bg-night-deep/90 p-4 backdrop-blur md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:gap-6">
        <Brand compact />
        <nav aria-label="Main" className="grid gap-1">
          {items.map((item) => (
            <SideLink key={item.to} item={item} />
          ))}
        </nav>
        <div className="mt-auto grid gap-2 text-sm text-ice-muted">
          <div>
            <p className="m-0 text-ice">{actor.name || '…'}</p>
            <p className="m-0">{actor.isCoordinator ? 'Coordinator' : 'Volunteer'}</p>
          </div>
          <ConnectionStatus />
          <Button size="sm" variant="secondary" onClick={() => void signOut()}>
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </Button>
        </div>
      </aside>

      <div className="relative z-10 flex min-w-0 flex-col pb-16 md:pb-0">
        <div role="note" className="bg-frost-soft px-4 py-1.5 text-center text-xs text-night">
          Demo data: all organisations and people are fictional.
        </div>

        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 md:px-6">
          <div className="md:hidden">
            <Brand />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <TraceToggle />
            <span className="hidden items-center gap-1.5 rounded-full bg-frost-soft sm:inline-flex px-3 py-1 text-xs whitespace-nowrap text-night">
              <Snowflake size={14} aria-hidden="true" />
              Tonight · 9°C (demo)
            </span>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pb-8 md:px-6">
          <Outlet />
        </main>

        <footer className="mt-4">
          <SnowyLandscape />
          <p className="m-0 bg-[#eaf4fb]/50 px-4 py-2 text-center text-xs text-night">
            The Blanket Run · built for WinterHacks · demo data is fictional
          </p>
        </footer>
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

      <TracePanel />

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
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-md px-3 py-2 text-left text-ice hover:bg-night-border"
          >
            Sign out ({actor.name || 'you'})
          </button>
        </div>
      ) : null}
    </div>
  )
}
