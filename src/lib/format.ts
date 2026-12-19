import type { ClaimStatus, ItemType, Priority } from '../../shared/domain/types'
import { ITEM_LABEL } from '../../shared/domain/types'

/** "18 s ago", "5 min ago", "2 h ago". */
export function timeAgo(iso: string | number | undefined, now = Date.now()): string {
  if (iso === undefined) return ''
  const t = typeof iso === 'number' ? iso : Date.parse(iso)
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 60) return `${s} s ago`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} h ago`
  return `${Math.round(h / 24)} d ago`
}

/** Server timestamps shown in local (IST) time. */
export function localTime(iso: string | undefined): string {
  if (!iso) return ''
  return new Date(iso).toLocaleString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  })
}

export const units = (n: number, type: ItemType) =>
  n === 1 ? `1 ${ITEM_LABEL[type].replace(/s$/, '')}` : `${n} ${ITEM_LABEL[type]}`

export const ITEM_SHORT: Record<ItemType, string> = {
  BLANKET: 'Blankets',
  JACKET_ADULT: 'Adult jackets',
  JACKET_CHILD: 'Child jackets',
}

export const PRIORITY_TONE: Record<Priority, 'danger' | 'warn' | 'info'> = {
  URGENT: 'danger',
  HIGH: 'warn',
  NORMAL: 'info',
}

export const CLAIM_STATUS: Record<
  ClaimStatus,
  { label: string; tone: 'info' | 'warn' | 'success' | 'danger' | 'neutral' }
> = {
  CLAIMED: { label: 'Claimed', tone: 'info' },
  PICKED_UP: { label: 'In transit', tone: 'warn' },
  DELIVERED: { label: 'Delivered', tone: 'success' },
  RELEASED: { label: 'Released', tone: 'neutral' },
  AUTO_RELEASED: { label: 'Auto-released', tone: 'neutral' },
  NEEDS_REVIEW: { label: 'Needs review', tone: 'danger' },
  RETURNED: { label: 'Returned', tone: 'neutral' },
}

export const ACTIVE_RUN: readonly ClaimStatus[] = ['CLAIMED', 'PICKED_UP', 'NEEDS_REVIEW']
