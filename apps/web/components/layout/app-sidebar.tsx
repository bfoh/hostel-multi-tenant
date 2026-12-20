'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { ChevronDown, Lock, PanelLeftClose, PanelLeftOpen } from 'lucide-react'

import { cn, initials } from '@/lib/utils'
import { useTenant } from '@/components/providers/tenant-provider'
import { SidebarDraftBadge } from '@/components/payments/sidebar-draft-badge'
import { SidebarEnquiryBadge } from '@/components/waiting-list/sidebar-enquiry-badge'
import { UnreadBadge } from '@/components/messages/unread-badge'
import { BeddiloMark } from '@/components/brand/beddilo-logo'
import { Tooltip } from '@/components/ui/tooltip'
import {
  activeNavHref,
  isAdminRole,
  SETTINGS_ITEM,
  visibleGroups,
  type NavBadgeKind,
  type NavItemDef,
} from './nav-config'

export { isAdminRole }

/**
 * Owner/staff sidebar: black, grouped, collapsible (248 px ↔ 64 px with
 * tooltips). Groups fold open/closed and remember it. The live badges
 * (unread messages, bank drafts, website enquiries) always render so their
 * realtime subscriptions stay alive whether the sidebar is collapsed or
 * a group is folded.
 */

interface AppSidebarProps {
  user: User
  tenantRole: string
  tenantId: string
  initialDraftCount: number
  initialEnquiryCount: number
  /** Desktop rail collapsed to icons */
  collapsed?: boolean
  onCollapsedChange?: (v: boolean) => void
  /** 'rail' = desktop column, 'sheet' = inside the phone menu */
  variant?: 'rail' | 'sheet'
  /**
   * Mount the live (realtime) count badges. Their channel names are fixed, so
   * only ONE sidebar instance may have them at a time; the shell passes true to
   * whichever is visible (rail on desktop, sheet on phones).
   */
  liveBadges?: boolean
  className?: string
}

const FOLD_KEY = 'bd.sidebar.folded'
const SHEET_KEY = 'bd.drawer.open'

export function AppSidebar({
  user,
  tenantRole,
  tenantId,
  initialDraftCount,
  initialEnquiryCount,
  collapsed = false,
  onCollapsedChange,
  variant = 'rail',
  liveBadges = true,
  className,
}: AppSidebarProps) {
  const pathname = usePathname() ?? ''
  const { tenantName, tenantLogo } = useTenant()
  const groups = visibleGroups(tenantRole)
  const isAdmin = isAdminRole(tenantRole)
  const active = activeNavHref(pathname, tenantRole)
  const isCollapsed = variant === 'rail' && collapsed

  const [folded, setFolded] = React.useState<Record<string, boolean>>({})
  React.useEffect(() => {
    try {
      setFolded(JSON.parse(localStorage.getItem(FOLD_KEY) ?? '{}'))
    } catch {
      /* ignore */
    }
  }, [])
  function toggleGroup(id: string) {
    setFolded((f) => {
      const next = { ...f, [id]: !f[id] }
      try {
        localStorage.setItem(FOLD_KEY, JSON.stringify(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }

  // Phone drawer: sections open like an accordion. The section holding the
  // current page starts open; the rest start closed. Choices are remembered.
  const [sheetOpen, setSheetOpen] = React.useState<Record<string, boolean>>({})
  React.useEffect(() => {
    if (variant !== 'sheet') return
    try {
      setSheetOpen(JSON.parse(localStorage.getItem(SHEET_KEY) ?? '{}'))
    } catch {
      /* ignore */
    }
  }, [variant])
  function toggleSheetGroup(id: string, wasOpen: boolean) {
    setSheetOpen((o) => {
      const next = { ...o, [id]: !wasOpen }
      try {
        localStorage.setItem(SHEET_KEY, JSON.stringify(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }

  function badgeFor(kind?: NavBadgeKind) {
    if (!kind || !liveBadges) return null
    let badge: React.ReactNode = null
    if (kind === 'unread') badge = <UnreadBadge userId={user.id} />
    else if (kind === 'drafts' && tenantId)
      badge = <SidebarDraftBadge tenantId={tenantId} initialCount={initialDraftCount} compact={isCollapsed} />
    else if (kind === 'enquiries' && tenantId)
      badge = <SidebarEnquiryBadge tenantId={tenantId} initialCount={initialEnquiryCount} compact={isCollapsed} />
    return badge ? <BadgeBoundary>{badge}</BadgeBoundary> : null
  }

  // Fade the list edges when there's more to scroll, so no item looks cut off
  const navRef = React.useRef<HTMLElement>(null)
  const [fade, setFade] = React.useState({ top: false, bottom: false })
  const updateFade = React.useCallback(() => {
    const n = navRef.current
    if (!n) return
    const top = n.scrollTop > 2
    const bottom = n.scrollTop + n.clientHeight < n.scrollHeight - 2
    setFade((f) => (f.top === top && f.bottom === bottom ? f : { top, bottom }))
  }, [])
  React.useEffect(() => {
    const n = navRef.current
    if (!n) return
    updateFade()
    const ro = new ResizeObserver(updateFade)
    ro.observe(n)
    if (n.firstElementChild) ro.observe(n.firstElementChild)
    return () => ro.disconnect()
  }, [updateFade])
  // Keep the current page in view when the list is long
  React.useEffect(() => {
    // Start the list at the active item's group heading, so no half-cut row sits at the top;
    // fall back to keeping the item itself in view (scroll-padding gives it 48 px of air).
    const n = navRef.current
    const el = n?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!n || !el) return
    const group = el.closest<HTMLElement>('[data-nav-group]')
    const navTop = n.getBoundingClientRect().top
    const elBox = el.getBoundingClientRect()
    if (elBox.top >= navTop + 48 && elBox.bottom <= navTop + n.clientHeight - 48) return
    const groupTop = group ? group.getBoundingClientRect().top - navTop + n.scrollTop - 12 : null
    if (groupTop !== null && elBox.bottom - navTop + n.scrollTop - groupTop <= n.clientHeight - 48) n.scrollTop = groupTop
    else el.scrollIntoView({ block: 'nearest' })
  }, [active])

  return (
    <aside
      aria-label="Main"
      className={cn(
        'sidebar on-dark flex h-full flex-col bg-sidebar-bg text-sidebar-text',
        variant === 'rail' && 'sidebar-transition border-r border-sidebar-border',
        variant === 'rail' && (isCollapsed ? 'w-sidebar-collapsed' : 'w-sidebar'),
        className,
      )}
    >
      {/* Property identity */}
      {variant === 'rail' && (
        <div
          className={cn('flex shrink-0 items-center gap-2.5 border-b border-sidebar-border px-3', isCollapsed && 'justify-center px-0')}
          style={{ paddingTop: 'env(safe-area-inset-top)', height: 'calc(var(--header-h) + env(safe-area-inset-top))' }}
        >
          <PropertyMark name={tenantName} logo={tenantLogo} />
          {!isCollapsed && (
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white" title={tenantName ?? undefined}>
              {tenantName ?? 'My property'}
            </span>
          )}
        </div>
      )}

      <nav
        ref={navRef}
        onScroll={updateFade}
        aria-label="Main navigation"
        className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain [scroll-padding-block:48px]', variant === 'sheet' ? 'px-3 pb-6 pt-3' : 'pb-12 pt-3', variant === 'rail' && (isCollapsed ? 'px-2' : 'px-2.5'))}
        style={fadeMask(fade)}
      >
        <div className={cn('flex flex-col', variant === 'sheet' ? 'gap-1' : 'gap-4')}>
          {variant === 'sheet' && groups.map((g) => {
            const hasActive = g.items.some((i) => i.href === active)
            if (!g.label) {
              return (
                <ul key={g.id} data-nav-group className="mb-2 flex flex-col gap-0.5">
                  {g.items.map((item) => (
                    <SheetLink key={item.href} item={item} active={item.href === active} badge={badgeFor(item.badge)} />
                  ))}
                </ul>
              )
            }
            const open = sheetOpen[g.id] ?? hasActive
            const listId = `drawer-${g.id}`
            return (
              <div key={g.id} data-nav-group className={cn('rounded-xl transition-colors duration-200', open && 'bg-white/[0.03]')}>
                <button
                  type="button"
                  onClick={() => toggleSheetGroup(g.id, open)}
                  aria-expanded={open}
                  aria-controls={listId}
                  className="flex h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium text-white/90 transition-colors active:bg-white/[0.06]"
                >
                  <span className="min-w-0 flex-1 truncate">{g.label}</span>
                  {hasActive && !open && <span className="size-1.5 rounded-full bg-brand-on-dark" aria-hidden="true" />}
                  <span className="text-xs tabular-nums text-sidebar-muted" aria-hidden="true">{g.items.length}</span>
                  <ChevronDown
                    className={cn('size-4 text-sidebar-muted transition-transform duration-300 [transition-timing-function:var(--ease-enter)]', open && 'rotate-180')}
                    aria-hidden="true"
                  />
                </button>
                <div
                  id={listId}
                  className="grid transition-[grid-template-rows] duration-300 [transition-timing-function:var(--ease-enter)] motion-reduce:transition-none"
                  style={{ gridTemplateRows: open ? '1fr' : '0fr' }}
                  inert={!open}
                >
                  <ul className="flex min-h-0 flex-col gap-0.5 overflow-hidden px-1.5">
                    {g.items.map((item, i) => (
                      <SheetLink
                        key={item.href}
                        item={item}
                        active={item.href === active}
                        badge={badgeFor(item.badge)}
                        className={cn(i === g.items.length - 1 && 'mb-1.5')}
                      />
                    ))}
                  </ul>
                </div>
              </div>
            )
          })}
          {variant === 'rail' && groups.map((g) => {
            const hasActive = g.items.some((i) => i.href === active)
            const isFolded = Boolean(g.label) && !isCollapsed && folded[g.id] && !hasActive
            const listId = `nav-${g.id}`
            return (
              <div key={g.id} data-nav-group>
                {g.label && !isCollapsed && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(g.id)}
                    aria-expanded={!isFolded}
                    aria-controls={listId}
                    className="group/gl mb-0.5 flex h-11 w-full items-center lg:h-7 justify-between rounded-md px-2 text-xs font-medium text-sidebar-muted transition-colors hover:text-sidebar-text"
                  >
                    {g.label}
                    <ChevronDown
                      className={cn('size-3.5 opacity-0 transition-[opacity,transform] duration-fast group-hover/gl:opacity-100 group-focus-visible/gl:opacity-100', isFolded && '-rotate-90 opacity-100')}
                      aria-hidden="true"
                    />
                  </button>
                )}
                {g.label && isCollapsed && <div className="mx-2 mb-2 border-t border-sidebar-border" aria-hidden="true" />}
                <ul id={listId} className={cn('flex flex-col gap-px', isFolded && 'hidden')}>
                  {g.items.map((item) => (
                    <SidebarLink key={item.href} item={item} active={item.href === active} collapsed={isCollapsed} badge={badgeFor(item.badge)} />
                  ))}
                </ul>
              </div>
            )
          })}

          {!isAdmin && !isCollapsed && (
            <p className="mx-2 mt-3 flex items-center gap-2 rounded-md border border-sidebar-border px-2.5 py-2 text-xs leading-4 text-sidebar-muted">
              <Lock className="size-3.5 shrink-0" aria-hidden="true" />
              Money, reports and team pages are for owners and managers.
            </p>
          )}
        </div>
      </nav>

      {(isAdmin || variant === 'rail') && (
      <div className={cn('shrink-0 border-t border-sidebar-border py-2', isCollapsed ? 'px-2' : variant === 'sheet' ? 'px-3' : 'px-2.5')}>
        {isAdmin && (
          <ul className={cn(variant === 'rail' && 'mb-1')}>
            {variant === 'sheet'
              ? <SheetLink item={SETTINGS_ITEM} active={active === SETTINGS_ITEM.href} />
              : <SidebarLink item={SETTINGS_ITEM} active={active === SETTINGS_ITEM.href} collapsed={isCollapsed} />}
          </ul>
        )}
        {variant === 'rail' && onCollapsedChange && (
          <Tooltip content={isCollapsed ? 'Expand sidebar' : undefined} side="right">
            <button
              type="button"
              onClick={() => onCollapsedChange(!isCollapsed)}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={cn(
                'flex h-8 w-full items-center gap-3 rounded-md px-2 text-[13px] text-sidebar-muted transition-colors hover:bg-sidebar-item-hover hover:text-sidebar-text',
                isCollapsed && 'justify-center px-0',
              )}
            >
              {isCollapsed ? <PanelLeftOpen className="size-4" aria-hidden="true" /> : <PanelLeftClose className="size-4" aria-hidden="true" />}
              {!isCollapsed && 'Collapse'}
            </button>
          </Tooltip>
        )}
      </div>
      )}
    </aside>
  )
}

function SidebarLink({ item, active, collapsed, badge }: { item: NavItemDef; active: boolean; collapsed: boolean; badge?: React.ReactNode }) {
  const Icon = item.icon
  const link = (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? item.label : undefined}
      className={cn(
        'relative flex h-9 items-center gap-3 rounded-md px-2 text-[13px] transition-colors duration-fast lg:h-8',
        // Phone sheet: comfortable 44 px rows
        'max-lg:h-11 max-lg:text-sm',
        collapsed && 'justify-center px-0',
        // The left bar (plus white text) is the only "you are here" marker; hover tint only on hover-capable devices
        active
          ? 'font-medium text-white before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-brand-on-dark'
          : 'text-sidebar-text hover:bg-sidebar-item-hover hover:text-white',
        // Count badges come from other areas: one token for all of them (11 px, danger fill)
        !collapsed &&
          '[&>span.ml-auto]:min-w-[20px] [&>span.ml-auto]:rounded-full [&>span.ml-auto]:bg-danger [&>span.ml-auto]:px-1.5 [&>span.ml-auto]:py-0 [&>span.ml-auto]:text-center [&>span.ml-auto]:text-xs [&>span.ml-auto]:font-semibold [&>span.ml-auto]:leading-5 [&>span.ml-auto]:text-white',
        // Collapsed rail: a corner dot that never moves the icon (the count stays in the tooltip/label)
        collapsed &&
          '[&>span]:absolute [&>span]:right-2 [&>span]:top-1.5 [&>span]:ml-0 [&>span]:size-2 [&>span]:min-w-0 [&>span]:overflow-hidden [&>span]:rounded-full [&>span]:bg-danger [&>span]:p-0 [&>span]:text-[0px] [&>span]:ring-2 [&>span]:ring-sidebar-bg',
      )}
    >
      <Icon className={cn('size-4 shrink-0', active ? 'text-white' : 'text-sidebar-muted')} aria-hidden="true" />
      {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
      {badge}
    </Link>
  )
  return <li>{collapsed ? <Tooltip content={item.label} side="right">{link}</Tooltip> : link}</li>
}

/** Phone drawer row: 44 px, rounded, a soft lit pill for the current page. */
function SheetLink({ item, active, badge, className }: { item: NavItemDef; active: boolean; badge?: React.ReactNode; className?: string }) {
  const Icon = item.icon
  return (
    <li className={className}>
      <Link
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'relative flex h-11 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors duration-150',
          active
            ? 'bg-white/[0.09] font-medium text-white before:absolute before:inset-y-2.5 before:left-0 before:w-[3px] before:rounded-full before:bg-brand-on-dark'
            : 'text-sidebar-text active:bg-white/[0.06] active:text-white',
          '[&>span.ml-auto]:min-w-[20px] [&>span.ml-auto]:rounded-full [&>span.ml-auto]:bg-danger [&>span.ml-auto]:px-1.5 [&>span.ml-auto]:py-0 [&>span.ml-auto]:text-center [&>span.ml-auto]:text-xs [&>span.ml-auto]:font-semibold [&>span.ml-auto]:leading-5 [&>span.ml-auto]:text-white',
        )}
      >
        <Icon className={cn('size-[18px] shrink-0', active ? 'text-brand-on-dark' : 'text-sidebar-muted')} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {badge}
      </Link>
    </li>
  )
}

export function PropertyMark({ name, logo, size = 'sm' }: { name: string | null; logo: string | null; size?: 'sm' | 'lg' }) {
  const box = size === 'lg' ? 'size-10 rounded-lg' : 'size-7 rounded-md'
  const img = size === 'lg' ? 'size-10' : 'size-7'
  return (
    <div className={cn('flex shrink-0 items-center justify-center overflow-hidden bg-white/10 ring-1 ring-white/10', box)}>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className={cn('object-cover', img)} />
      ) : name ? (
        <span className={cn('font-semibold text-white', size === 'lg' ? 'text-sm' : 'text-xs')}>{initials(name)}</span>
      ) : (
        <BeddiloMark tone="paper" variant="small" title="" className={img} />
      )}
    </div>
  )
}

/** A failing count badge (e.g. realtime unavailable) must never take the navigation down. */
class BadgeBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    if (process.env.NODE_ENV !== 'production') console.warn('[sidebar] badge failed', error)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function fadeMask(f: { top: boolean; bottom: boolean }): React.CSSProperties | undefined {
  if (!f.top && !f.bottom) return undefined
  // Short and light: the list's 32 px bottom padding takes most of it, and an
  // item passing under it dims only slightly, so nothing reads as disabled.
  const g = `linear-gradient(to bottom, ${f.top ? 'rgb(0 0 0 / 0.35) 0, #000 16px' : '#000 0'}, ${f.bottom ? '#000 calc(100% - 28px), rgb(0 0 0 / 0.35) 100%' : '#000 100%'})`
  return { maskImage: g, WebkitMaskImage: g }
}
