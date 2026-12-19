import {
  Activity,
  Boxes,
  ClipboardList,
  Flag,
  FlaskConical,
  Home,
  Map,
  RotateCcw,
  Search,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  coordinatorOnly?: boolean
  /** Shown in the mobile bottom bar (the rest go under "More"). */
  primary?: boolean
  end?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: Home, primary: true, end: true },
  { to: '/runs/find', label: 'Find a run', icon: Search, primary: true },
  { to: '/runs/mine', label: 'My runs', icon: Map, primary: true },
  { to: '/needs', label: 'Shelter needs', icon: ClipboardList },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/activity', label: 'Activity', icon: Activity },
  { to: '/coordinator/board', label: 'Run board', icon: Flag, coordinatorOnly: true },
  { to: '/coordinator/race-lab', label: 'Race Lab', icon: FlaskConical, coordinatorOnly: true },
  { to: '/coordinator/demo', label: 'Reset demo', icon: RotateCcw, coordinatorOnly: true },
]
