'use client'

import * as React from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { cn } from '@/lib/utils'

/**
 * Tooltip — a short hint on hover/focus. Never the only way to learn
 * something important (phones have no hover); icon buttons still need
 * aria-label.
 *
 *   <Tooltip content="Export as CSV"><IconButton label="Export" icon={<Download/>} /></Tooltip>
 *
 * TooltipProvider is mounted in the app shell; a stand-alone Tooltip
 * creates its own provider if none is found.
 *
 * Safe to use from server pages (e.g. inside a TD actions cell): the server
 * and the first client render output the bare child, and the Radix wrapper
 * attaches after hydration, so the two never disagree. A tooltip can't open
 * before hydration anyway.
 */
const noop = () => () => {}
function useHydrated() {
  return React.useSyncExternalStore(noop, () => true, () => false)
}

export const TooltipProvider = TooltipPrimitive.Provider

export function Tooltip({
  content,
  side = 'top',
  align = 'center',
  delay = 300,
  children,
  className,
}: {
  content: React.ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  delay?: number
  children: React.ReactElement
  className?: string
}) {
  const hydrated = useHydrated()
  if (!content || !hydrated) return children
  return (
    <TooltipPrimitive.Provider delayDuration={delay} skipDelayDuration={200}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side={side}
            align={align}
            sideOffset={6}
            collisionPadding={8}
            className={cn(
              'z-50 max-w-xs rounded-md bg-[#1C1B18] px-2.5 py-1.5 text-xs font-medium leading-4 text-white shadow-md',
              'data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0',
              className,
            )}
          >
            {content}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}
