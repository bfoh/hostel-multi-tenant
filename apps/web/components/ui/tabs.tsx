'use client'

import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { ChevronDown } from 'lucide-react'
import { CountBadge } from './badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './dropdown-menu'

/**
 * Tabs — underline tabs for switching views of the same thing.
 *
 * In-page panels (Radix, arrow keys):
 *   <Tabs defaultValue="details">
 *     <TabsList><TabsTrigger value="details">Details</TabsTrigger><TabsTrigger value="payments" count={3}>Payments</TabsTrigger></TabsList>
 *     <TabsContent value="details">…</TabsContent>
 *   </Tabs>
 *
 * URL tabs (each tab is a route or ?status=, server-rendered):
 *   <LinkTabs items={[{ href: '/bookings', label: 'All', count: 42 }, …]} active="/bookings" />
 *
 * In-page Tabs scroll sideways on phones with an edge fade; LinkTabs move
 * the tabs that don't fit into a "More" menu.
 */
export const Tabs = TabsPrimitive.Root

const listClass = 'scroll-fade-x no-scrollbar flex items-end gap-5 overflow-x-auto border-b border-border'
const triggerClass = cn(
  'relative -mb-px inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 border-transparent px-0.5 text-sm font-medium text-text-secondary transition-colors duration-fast md:h-10',
  'hover:text-text-primary',
)
const activeClass = 'border-brand text-text-primary'

export const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => <TabsPrimitive.List ref={ref} className={cn(listClass, className)} {...props} />)
TabsList.displayName = 'TabsList'

export const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> & { count?: number }
>(({ className, count, children, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(triggerClass, 'data-[state=active]:border-brand data-[state=active]:text-text-primary', className)}
    {...props}
  >
    {children}
    {count !== undefined && <CountBadge count={count} />}
  </TabsPrimitive.Trigger>
))
TabsTrigger.displayName = 'TabsTrigger'

export const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => <TabsPrimitive.Content ref={ref} className={cn('pt-5 focus-visible:outline-none', className)} {...props} />)
TabsContent.displayName = 'TabsContent'

export interface LinkTabItem {
  href: string
  label: React.ReactNode
  count?: number
}

const MORE_W = 88 // room kept for the "More" button when tabs overflow
const GAP = 20 // gap-5

/**
 * URL tabs. When the tabs don't fit (phones), the ones that don't fit move
 * into a "More" menu, so no label is ever cut mid-word. If the current tab
 * is one of them, the More button shows its name and the active underline.
 */
export function LinkTabs({
  items,
  active,
  className,
  'aria-label': ariaLabel = 'Sections',
}: {
  items: LinkTabItem[]
  /** href of the current tab */
  active: string
  className?: string
  'aria-label'?: string
}) {
  const wrapRef = React.useRef<HTMLDivElement>(null)
  const measureRef = React.useRef<HTMLDivElement>(null)
  // null = not measured yet (server render and first paint scroll sideways with a fade)
  const [fit, setFit] = React.useState<number | null>(null)

  React.useEffect(() => {
    const wrap = wrapRef.current
    const measure = measureRef.current
    if (!wrap || !measure) return
    const calc = () => {
      const widths = Array.from(measure.children).map((c) => (c as HTMLElement).offsetWidth)
      const avail = wrap.clientWidth
      const total = widths.reduce((a, w) => a + w, 0) + GAP * Math.max(0, widths.length - 1)
      if (total <= avail) return setFit(items.length)
      let used = 0
      let n = 0
      for (const w of widths) {
        const next = used + (n ? GAP : 0) + w
        if (next + GAP + MORE_W > avail) break
        used = next
        n++
      }
      setFit(Math.max(1, n))
    }
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(wrap)
    ro.observe(measure) // natural widths change when the web font arrives
    document.fonts?.ready.then(calc).catch(() => {})
    return () => ro.disconnect()
  }, [items.length])

  const shown = fit === null ? items : items.slice(0, fit)
  const hidden = fit === null ? [] : items.slice(fit)
  const activeHidden = hidden.find((t) => t.href === active)

  const tab = (t: LinkTabItem) => {
    const on = t.href === active
    return (
      <Link key={t.href} href={t.href} aria-current={on ? 'page' : undefined} className={cn(triggerClass, on && activeClass)}>
        {t.label}
        {t.count !== undefined && <CountBadge count={t.count} />}
      </Link>
    )
  }

  return (
    <div ref={wrapRef} className={cn('relative', className)}>
      {/* Hidden copy used only to measure natural tab widths. The clip box
          keeps it from widening the page (it's wider than a phone). */}
      <div aria-hidden="true" className="pointer-events-none invisible absolute inset-0 overflow-hidden">
        <div ref={measureRef} className="absolute left-0 top-0 flex w-max gap-5 whitespace-nowrap" inert>
          {items.map((t) => (
            <span key={t.href} className={triggerClass}>
              {t.label}
              {t.count !== undefined && <CountBadge count={t.count} />}
            </span>
          ))}
        </div>
      </div>
      <nav aria-label={ariaLabel} className={cn(listClass, fit !== null && hidden.length > 0 && 'overflow-visible [mask-image:none] [-webkit-mask-image:none]')}>
        {shown.map(tab)}
        {hidden.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn(triggerClass, activeHidden && activeClass, 'data-[state=open]:text-text-primary')}
              aria-label={activeHidden ? undefined : 'More sections'}
            >
              {activeHidden ? activeHidden.label : 'More'}
              <ChevronDown className="size-4" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {hidden.map((t) => (
                <DropdownMenuItem key={t.href} asChild>
                  <Link href={t.href} aria-current={t.href === active ? 'page' : undefined} className={cn(t.href === active && 'font-semibold')}>
                    {t.label}
                    {t.count !== undefined && <CountBadge count={t.count} />}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </nav>
    </div>
  )
}
