import { BedDouble, Building2, Hotel, LayoutGrid } from 'lucide-react'
import type { MarketplaceVertical } from '@/lib/directory'

export type StayFilter = MarketplaceVertical | 'all'

/** The kind-of-stay tabs (drawn by SearchPanel), in order. "All" leads: no
 *  kind of stay is the default (DESIGN.md, section 2). */
export const STAY_TABS: Array<{ key: StayFilter; label: string; icon: typeof Hotel }> = [
  { key: 'all', label: 'All', icon: LayoutGrid },
  { key: 'hostel', label: 'Hostels', icon: BedDouble },
  { key: 'hotel', label: 'Hotels', icon: Hotel },
  { key: 'apartment', label: 'Apartments', icon: Building2 },
]

/** Homepage URL for a tab; "All" is the plain homepage. */
export function stayTabHref(key: StayFilter): string {
  return key === 'all' ? '/' : `/?stay=${key}`
}
