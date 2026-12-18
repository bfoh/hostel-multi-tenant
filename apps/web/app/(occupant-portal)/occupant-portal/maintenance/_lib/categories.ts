import { formatRelative } from '@/lib/format'
import {
  Droplets, Zap, Wind, Building2, Sofa, Cpu, SprayCan, Bug, Shield, MoreHorizontal,
  type LucideIcon,
} from 'lucide-react'

/** Request categories. `value` is what the API stores, never change it. */
export const MAINTENANCE_CATEGORIES: { value: string; label: string; Icon: LucideIcon }[] = [
  { value: 'plumbing',     label: 'Plumbing',          Icon: Droplets },
  { value: 'electrical',   label: 'Electrical',        Icon: Zap },
  { value: 'hvac',         label: 'Air conditioning',  Icon: Wind },
  { value: 'structural',   label: 'Structural',   Icon: Building2 },
  { value: 'furniture',    label: 'Furniture',         Icon: Sofa },
  { value: 'appliance',    label: 'Appliance',         Icon: Cpu },
  { value: 'cleaning',     label: 'Cleaning',          Icon: SprayCan },
  { value: 'pest_control', label: 'Pest control',             Icon: Bug },
  { value: 'security',     label: 'Security',          Icon: Shield },
  { value: 'other',        label: 'Other',    Icon: MoreHorizontal },
]

const BY_VALUE = new Map(MAINTENANCE_CATEGORIES.map((c) => [c.value, c]))

export function categoryOf(value: string | null | undefined) {
  return BY_VALUE.get(value ?? '') ?? {
    value: value ?? 'other',
    label: value ? value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : 'Other',
    Icon: MoreHorizontal,
  }
}

/** "Room A-101 · Block A" (avoids "Block Block A" when the block is already named). */
export function roomLabel(room: { room_number?: string | null; block?: string | null } | null | undefined) {
  if (!room?.room_number) return null
  const block = room.block?.trim()
  if (!block) return `Room ${room.room_number}`
  // "A-101" already names block A: don't repeat it.
  if (String(room.room_number).toUpperCase().startsWith(block.replace(/^block\s*/i, '').toUpperCase())) return `Room ${room.room_number}`
  return `Room ${room.room_number} · ${/^block\b/i.test(block) ? block : `Block ${block}`}`
}

/** Filter buckets for the list. Open includes on hold; Closed covers completed and cancelled. */
export const STATUS_BUCKETS = {
  open: ['open', 'on_hold'],
  in_progress: ['in_progress'],
  done: ['completed', 'cancelled', 'resolved'],
} as const
export type StatusBucket = keyof typeof STATUS_BUCKETS

/**
 * "just now", "2 h ago", then the date: never a future time. Seeded or
 * clock-skewed timestamps can sit a few hours ahead of the server; a
 * report can't have been made in the future, so clamp to now.
 */
export function reportedAgo(d: string | null | undefined, now: Date = new Date()): string {
  if (!d) return '—'
  const t = new Date(d)
  if (Number.isNaN(t.getTime())) return '—'
  // Compact, the same as the staff app: "22h ago", "6d ago", "5m ago".
  return formatRelative(t.getTime() > now.getTime() ? now : t, now)
    .replace(/^(\d+) min ago$/, '$1m ago')
    .replace(/^(\d+) (h|d) ago$/, '$1$2 ago')
}
