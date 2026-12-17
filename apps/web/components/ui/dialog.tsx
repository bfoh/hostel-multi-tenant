'use client'

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Dialog — centred modal for short, focused tasks. Focus is trapped,
 * Escape and the scrim close it, focus returns to the trigger.
 * On phones it becomes a bottom sheet (full width, rounded top).
 *
 *   <Dialog open={open} onOpenChange={setOpen}>
 *     <DialogTrigger asChild><Button>Record payment</Button></DialogTrigger>
 *     <DialogContent title="Record payment" description="Ama Owusu · BK-1042">
 *       …form…
 *       <DialogFooter><DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose><Button>Save</Button></DialogFooter>
 *     </DialogContent>
 *   </Dialog>
 *
 * For yes/no questions use <ConfirmDialog> or `useConfirm()` (confirm-dialog.tsx).
 */
export const Dialog = DialogPrimitive.Root
export const DialogTrigger = DialogPrimitive.Trigger
export const DialogClose = DialogPrimitive.Close
export const DialogPortal = DialogPrimitive.Portal

export const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-50 bg-[rgb(10_10_9/0.45)]',
      'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0',
      className,
    )}
    {...props}
  />
))
DialogOverlay.displayName = 'DialogOverlay'

export interface DialogContentProps extends Omit<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>, "title"> {
  title?: React.ReactNode
  description?: React.ReactNode
  /** Hide the title visually (still announced) */
  hideTitle?: boolean
  size?: 'sm' | 'md' | 'lg' | 'xl'
  hideClose?: boolean
}

const sizes = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' }

export const DialogContent = React.forwardRef<React.ElementRef<typeof DialogPrimitive.Content>, DialogContentProps>(
  ({ className, children, title, description, hideTitle, size = 'md', hideClose, ...props }, ref) => (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={ref}
        {...(description ? {} : { 'aria-describedby': undefined })}
        className={cn(
          'fixed z-50 flex max-h-[92dvh] w-full flex-col bg-surface text-text-primary shadow-xl outline-none',
          // phone: bottom sheet
          'inset-x-0 bottom-0 rounded-t-xl pb-[env(safe-area-inset-bottom)]',
          'data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:duration-200 data-[state=closed]:duration-150',
          // ≥640: centred
          'sm:inset-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:pb-0',
          'sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:fade-in-0 sm:data-[state=open]:zoom-in-[0.97] sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=closed]:fade-out-0 sm:data-[state=closed]:zoom-out-[0.97]',
          sizes[size],
          className,
        )}
        {...props}
      >
        {title !== undefined && (
          <div className={cn('flex shrink-0 items-start justify-between gap-4 px-5 pb-1 pt-5', hideTitle && 'sr-only')}>
            <div className="min-w-0">
              <DialogPrimitive.Title className="font-sans text-[17px] font-semibold leading-6 text-text-primary">{title}</DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1 text-sm text-text-secondary">{description}</DialogPrimitive.Description>
              ) : null}
            </div>
          </div>
        )}
        {title === undefined && <DialogPrimitive.Title className="sr-only">Dialog</DialogPrimitive.Title>}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {!hideClose && (
          <DialogPrimitive.Close
            className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-md text-text-tertiary transition-colors hover:bg-surface-sunken hover:text-text-primary"
            aria-label="Close"
          >
            <X className="size-4" aria-hidden="true" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  ),
)
DialogContent.displayName = 'DialogContent'

/** Action row; stacks full-width on phones, right-aligned on desktop.
 *  Put it as the last child of DialogContent. */
export function DialogFooter({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        '-mx-5 -mb-4 mt-2 flex flex-col-reverse gap-2 border-t border-border-muted px-5 py-3 sm:flex-row sm:justify-end [&>*]:w-full sm:[&>*]:w-auto',
        className,
      )}
    >
      {children}
    </div>
  )
}

export const DialogTitle = DialogPrimitive.Title
export const DialogDescription = DialogPrimitive.Description
