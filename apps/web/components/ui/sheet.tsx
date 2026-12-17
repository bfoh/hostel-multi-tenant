'use client'

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DialogOverlay } from './dialog'

/**
 * Sheet — a panel that slides in from an edge (Radix Dialog underneath:
 * focus trapped, Escape closes, focus returns).
 *
 *   <Sheet open={open} onOpenChange={setOpen}>
 *     <SheetContent side="right" title="Filters">…</SheetContent>
 *   </Sheet>
 *
 * side: right (default, detail/edit panels, 420 px), left (navigation
 * drawer), bottom (phone action sheets), or "responsive": bottom sheet on
 * phones, right panel from 640 px. BottomSheet = Sheet with side="bottom".
 * Put actions in <SheetFooter> so they stay pinned.
 */
export const Sheet = DialogPrimitive.Root
export const SheetTrigger = DialogPrimitive.Trigger
export const SheetClose = DialogPrimitive.Close

type Side = 'right' | 'left' | 'bottom' | 'responsive'

const sideClasses: Record<Side, string> = {
  right:
    'inset-y-0 right-0 h-full w-full max-w-[420px] border-l border-border pt-[env(safe-area-inset-top)] data-[state=open]:slide-in-from-right data-[state=closed]:slide-out-to-right',
  left:
    'inset-y-0 left-0 h-full w-[85vw] max-w-[320px] border-r border-border pt-[env(safe-area-inset-top)] data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left',
  bottom:
    'inset-x-0 bottom-0 max-h-[90dvh] w-full rounded-t-xl pb-[env(safe-area-inset-bottom)] data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom',
  responsive: cn(
    'inset-x-0 bottom-0 max-h-[90dvh] w-full rounded-t-xl pb-[env(safe-area-inset-bottom)] data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom',
    'sm:inset-x-auto sm:inset-y-0 sm:right-0 sm:h-full sm:max-h-none sm:max-w-[420px] sm:rounded-none sm:border-l sm:border-border sm:pb-0',
    'sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:slide-in-from-right sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=closed]:slide-out-to-right',
  ),
}

export interface SheetContentProps extends Omit<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>, "title"> {
  side?: Side
  title?: React.ReactNode
  description?: React.ReactNode
  hideTitle?: boolean
  hideClose?: boolean
  /** Replace the default padded body (e.g. a nav list) */
  bare?: boolean
}

export const SheetContent = React.forwardRef<React.ElementRef<typeof DialogPrimitive.Content>, SheetContentProps>(
  ({ side = 'right', title, description, hideTitle, hideClose, bare, className, children, ...props }, ref) => (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={ref}
        {...(description ? {} : { 'aria-describedby': undefined })}
        className={cn(
          'fixed z-50 flex flex-col bg-surface text-text-primary shadow-xl outline-none',
          'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:duration-200 data-[state=closed]:duration-150 data-[state=open]:ease-out',
          sideClasses[side],
          className,
        )}
        {...props}
      >
        {(side === 'bottom' || side === 'responsive') && (
          <div className={cn('mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-border-strong', side === 'responsive' && 'sm:hidden')} aria-hidden="true" />
        )}
        {title !== undefined ? (
          <div className={cn('flex shrink-0 items-start justify-between gap-3 border-b border-border-muted px-5 py-4', hideTitle && 'sr-only')}>
            <div className="min-w-0">
              <DialogPrimitive.Title className="font-sans text-base font-semibold leading-6 text-text-primary">{title}</DialogPrimitive.Title>
              {description ? <DialogPrimitive.Description className="mt-0.5 text-[13px] text-text-secondary">{description}</DialogPrimitive.Description> : null}
            </div>
          </div>
        ) : (
          <DialogPrimitive.Title className="sr-only">Panel</DialogPrimitive.Title>
        )}
        {bare ? children : <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>}
        {!hideClose && (
          <DialogPrimitive.Close
            className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] flex size-10 items-center justify-center rounded-md text-text-tertiary transition-colors hover:bg-surface-sunken hover:text-text-primary md:size-9"
            aria-label="Close"
          >
            <X className="size-4" aria-hidden="true" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  ),
)
SheetContent.displayName = 'SheetContent'

export function SheetFooter({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('flex shrink-0 flex-col-reverse gap-2 border-t border-border-muted px-5 py-3 sm:flex-row sm:justify-end [&>*]:w-full sm:[&>*]:w-auto', className)}>
      {children}
    </div>
  )
}

export function BottomSheet(props: Omit<SheetContentProps, 'side'>) {
  return <SheetContent side="bottom" {...props} />
}
