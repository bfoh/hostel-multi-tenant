'use client'

import * as React from 'react'
import * as ToastPrimitive from '@radix-ui/react-toast'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Toast — brief confirmation after an action ("Payment recorded").
 * <Toaster/> is mounted once in app/layout.tsx; call from any client code:
 *
 *   import { toast } from '@/components/ui/toaster'
 *   toast.success('Payment recorded', 'GH₵450.00 from Ama Owusu')
 *   toast.error('Couldn’t save', 'Check your connection and try again')
 *   toast({ type: 'info', title: 'Link copied', action: { label: 'Undo', onClick: undo } })
 *
 * Errors stay 8 s, others 5 s; hover or focus pauses the timer; F8 jumps
 * to the toast region; swipe or the close button dismisses. Announced
 * politely (errors assertively). Bottom-centre on phones (above the tab
 * bar), bottom-right on desktop.
 */

export type ToastType = 'success' | 'error' | 'warning' | 'info'

export interface Toast {
  id: string
  type: ToastType
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
  duration?: number
}

let listeners: ((toasts: Toast[]) => void)[] = []
let current: Toast[] = []

function emit() {
  listeners.forEach((l) => l([...current]))
}

function dismiss(id: string) {
  current = current.filter((t) => t.id !== id)
  emit()
}

export function toast(message: Omit<Toast, 'id'>) {
  const id = Math.random().toString(36).slice(2)
  current = [...current.slice(-2), { ...message, id }]
  emit()
  return id
}

toast.success = (title: string, description?: string) => toast({ type: 'success', title, description })
toast.error = (title: string, description?: string) => toast({ type: 'error', title, description })
toast.warning = (title: string, description?: string) => toast({ type: 'warning', title, description })
toast.info = (title: string, description?: string) => toast({ type: 'info', title, description })
toast.dismiss = dismiss

const icons: Record<ToastType, { Icon: typeof Info; cls: string }> = {
  success: { Icon: CheckCircle2, cls: 'text-success' },
  error: { Icon: AlertCircle, cls: 'text-danger' },
  warning: { Icon: AlertTriangle, cls: 'text-warning' },
  info: { Icon: Info, cls: 'text-info' },
}

export function Toaster() {
  const [toasts, setToasts] = React.useState<Toast[]>([])

  React.useEffect(() => {
    listeners.push(setToasts)
    return () => {
      listeners = listeners.filter((l) => l !== setToasts)
    }
  }, [])

  return (
    <ToastPrimitive.Provider swipeDirection="right">
      {toasts.map((t) => {
        const { Icon, cls } = icons[t.type]
        return (
          <ToastPrimitive.Root
            key={t.id}
            type={t.type === 'error' ? 'foreground' : 'background'}
            duration={t.duration ?? (t.type === 'error' ? 8000 : 5000)}
            onOpenChange={(open) => {
              if (!open) setTimeout(() => dismiss(t.id), 160)
            }}
            className={cn(
              'pointer-events-auto relative flex w-full items-start gap-3 rounded-lg border border-border bg-surface p-3.5 pr-10 text-text-primary shadow-lg',
              'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-2 data-[state=open]:duration-200',
              'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-150',
              'data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)] data-[swipe=cancel]:translate-x-0 data-[swipe=end]:animate-out data-[swipe=end]:slide-out-to-right',
            )}
          >
            <Icon className={cn('mt-0.5 size-4 shrink-0', cls)} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <ToastPrimitive.Title className="text-sm font-semibold leading-5">{t.title}</ToastPrimitive.Title>
              {t.description && (
                <ToastPrimitive.Description className="mt-0.5 text-[13px] leading-[18px] text-text-secondary">{t.description}</ToastPrimitive.Description>
              )}
              {t.action && (
                <ToastPrimitive.Action
                  altText={t.action.label}
                  onClick={t.action.onClick}
                  className="mt-2 inline-flex h-11 items-center rounded-md border border-border-strong px-3 md:h-8 md:px-2.5 text-[13px] font-medium hover:bg-surface-sunken"
                >
                  {t.action.label}
                </ToastPrimitive.Action>
              )}
            </div>
            <ToastPrimitive.Close
              aria-label="Dismiss"
              className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-md text-text-tertiary hover:bg-surface-sunken hover:text-text-primary"
            >
              <X className="size-4" aria-hidden="true" />
            </ToastPrimitive.Close>
          </ToastPrimitive.Root>
        )
      })}
      <ToastPrimitive.Viewport
        className={cn(
          'fixed inset-x-0 z-[100] mx-auto flex w-full max-w-[420px] flex-col gap-2 px-4 outline-none',
          'bottom-[calc(env(safe-area-inset-bottom)+var(--toast-offset,1rem))]',
          'sm:inset-x-auto sm:right-4 sm:mx-0 sm:px-0',
        )}
      />
    </ToastPrimitive.Provider>
  )
}
