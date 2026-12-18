import type { ElementType } from 'react'
import {
  Activity, BarChart3, BedDouble, BookOpen, Bot, Building2, CalendarCheck, ClipboardCheck, ClipboardList,
  DollarSign, FileText, HardHat, Lightbulb, LayoutDashboard, ListOrdered, Megaphone, MessageCircle,
  MessageSquare, Monitor, Newspaper, Package, Search, Settings, Shield, ShoppingBag, Sparkles, Store, Tag, TrendingDown,
  UserCog, Users, UsersRound, Utensils, Banknote,
} from 'lucide-react'

/**
 * Owner/staff navigation (decision 2). Every route and every role rule is
 * the same as before the facelift; only grouping, order and labels changed.
 *
 *   'all'    — every signed-in role (was OPS_ITEMS)
 *   'admin'  — owner / manager / admin (was ADMIN_ITEMS + Settings)
 *   'drafts' — owner / accountant (was the Finance → Bank drafts link)
 */
/** owner: only the owner sees it (the page itself redirects everyone else) */
export type NavAudience = 'all' | 'admin' | 'drafts' | 'owner'
export type NavBadgeKind = 'unread' | 'drafts' | 'enquiries'

export interface NavItemDef {
  label: string
  href: string
  icon: ElementType
  audience: NavAudience
  badge?: NavBadgeKind
}

export interface NavGroupDef {
  id: string
  label?: string
  items: NavItemDef[]
}

export const NAV_GROUPS: NavGroupDef[] = [
  {
    id: 'today',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, audience: 'all' },
      { label: 'Today', href: '/ops', icon: Activity, audience: 'all' },
    ],
  },
  {
    id: 'front-desk',
    label: 'Front desk',
    items: [
      { label: 'Bookings', href: '/bookings', icon: CalendarCheck, audience: 'all' },
      { label: 'Rooms', href: '/rooms', icon: BedDouble, audience: 'all' },
      { label: 'Roommate match', href: '/bookings/matching', icon: UsersRound, audience: 'all' },
      { label: 'Kiosk', href: '/kiosk', icon: Monitor, audience: 'all' },
      { label: 'Shift close-out', href: '/shift-closeout', icon: ClipboardCheck, audience: 'admin' },
    ],
  },
  {
    id: 'guests',
    label: 'Guests',
    items: [
      { label: 'Occupants', href: '/occupants', icon: Users, audience: 'all' },
      { label: 'Messages', href: '/messages', icon: MessageCircle, audience: 'all', badge: 'unread' },
      { label: 'Announcements', href: '/communications', icon: Megaphone, audience: 'all' },
      { label: 'Waiting list', href: '/waiting-list', icon: ListOrdered, audience: 'admin', badge: 'enquiries' },
    ],
  },
  {
    id: 'money',
    label: 'Money',
    items: [
      { label: 'Payments', href: '/payments', icon: DollarSign, audience: 'admin' },
      { label: 'Bank drafts', href: '/payments/drafts', icon: Banknote, audience: 'drafts', badge: 'drafts' },
      { label: 'Invoices', href: '/invoices', icon: FileText, audience: 'admin' },
      { label: 'Expenses', href: '/accounting/expenses', icon: TrendingDown, audience: 'admin' },
      { label: 'Accounting', href: '/accounting', icon: BookOpen, audience: 'admin' },
    ],
  },
  {
    id: 'property',
    label: 'Property',
    items: [
      { label: 'Housekeeping', href: '/housekeeping', icon: Sparkles, audience: 'all' },
      { label: 'Maintenance', href: '/maintenance', icon: HardHat, audience: 'all' },
      { label: 'Lost and found', href: '/lost-found', icon: Search, audience: 'all' },
      { label: 'Security', href: '/security', icon: Shield, audience: 'all' },
      { label: 'Assets', href: '/assets', icon: Package, audience: 'admin' },
    ],
  },
  {
    id: 'sales',
    label: 'Food and sales',
    items: [
      { label: 'Food menu', href: '/food/menu', icon: Utensils, audience: 'all' },
      { label: 'Food orders', href: '/food/orders', icon: ShoppingBag, audience: 'all' },
      { label: 'Revenue points', href: '/revenue-points', icon: Store, audience: 'all' },
      { label: 'Marketing', href: '/marketing', icon: Tag, audience: 'all' },
    ],
  },
  {
    id: 'insights',
    label: 'Insights',
    items: [
      { label: 'Reports', href: '/reports', icon: BarChart3, audience: 'admin' },
      { label: 'Owner digest', href: '/owner-digest', icon: Newspaper, audience: 'owner' },
      { label: 'Intelligence', href: '/intelligence', icon: Lightbulb, audience: 'admin' },
      { label: 'AI assistant', href: '/ai', icon: Bot, audience: 'admin' },
      { label: 'Portfolio', href: '/portfolio', icon: Building2, audience: 'admin' },
    ],
  },
  {
    id: 'team',
    label: 'Team',
    items: [
      { label: 'Staff', href: '/staff', icon: UserCog, audience: 'admin' },
      { label: 'Activity log', href: '/activity', icon: ClipboardList, audience: 'admin' },
    ],
  },
]

export const SETTINGS_ITEM: NavItemDef = { label: 'Settings', href: '/settings', icon: Settings, audience: 'admin' }

const ADMIN_ROLES = new Set(['owner', 'manager', 'admin'])

export function isAdminRole(role: string) {
  return ADMIN_ROLES.has(role)
}

export function canSee(audience: NavAudience, role: string) {
  if (audience === 'all') return true
  if (audience === 'admin') return isAdminRole(role)
  if (audience === 'owner') return role === 'owner'
  return role === 'owner' || role === 'accountant'
}

export function visibleGroups(role: string): NavGroupDef[] {
  return NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => canSee(i.audience, role)) })).filter((g) => g.items.length > 0)
}

/** Longest matching href wins, so /payments/drafts doesn't also light up /payments. */
export function activeNavHref(pathname: string, role: string): string | null {
  let best: string | null = null
  const all = [...visibleGroups(role).flatMap((g) => g.items), ...(canSee('admin', role) ? [SETTINGS_ITEM] : [])]
  for (const i of all) {
    if ((pathname === i.href || pathname.startsWith(i.href + '/')) && (!best || i.href.length > best.length)) best = i.href
  }
  if (!best) {
    const parent = matchExtra(pathname)?.parent
    if (parent && all.some((i) => i.href === parent)) best = parent
  }
  return best
}

function matchExtra(pathname: string) {
  return EXTRA_PAGES.find((p) => pathname === p.href || pathname.startsWith(p.href + '/'))
}

export function findNavItem(href: string | null): { item: NavItemDef; group?: NavGroupDef } | null {
  if (!href) return null
  if (href === SETTINGS_ITEM.href) return { item: SETTINGS_ITEM }
  for (const g of NAV_GROUPS) for (const i of g.items) if (i.href === href) return { item: i, group: g }
  return null
}

/** Pages reachable from elsewhere (not in the menu) that still need a header label. */
/** Pages not in the menu. `parent` is the menu item that shows as current on them. */
const EXTRA_PAGES: { href: string; label: string; group?: string; parent?: string }[] = [
  { href: '/account', label: 'My account' },
]

/** Header label for a path: a known extra page, else the active menu item.
 *  `href` is set on sub-pages, so the top bar can link back to the section. */
export function pageLabelFor(pathname: string, role: string): { label: string; group?: string; href?: string } | null {
  const extra = matchExtra(pathname)
  if (extra) return { label: extra.label, group: extra.group, href: pathname === extra.href ? undefined : extra.href }
  const hit = findNavItem(activeNavHref(pathname, role))
  if (hit) return { label: hit.item.label, group: hit.group?.label, href: pathname === hit.item.href ? undefined : hit.item.href }
  return null
}
