'use client'

import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { CountBadge } from './badge'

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
 * The strip scrolls sideways on phones with a fade at the edge.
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
  return (
    <nav aria-label={ariaLabel} className={cn(listClass, className)}>
      {items.map((t) => {
        const on = t.href === active
        return (
          <Link key={t.href} href={t.href} aria-current={on ? 'page' : undefined} className={cn(triggerClass, on && activeClass)}>
            {t.label}
            {t.count !== undefined && <CountBadge count={t.count} />}
          </Link>
        )
      })}
    </nav>
  )
}
