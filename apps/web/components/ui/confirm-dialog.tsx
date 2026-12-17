'use client'

import * as React from 'react'
import * as AlertDialog from '@radix-ui/react-dialog'
import { AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './button'
import { DialogOverlay } from './dialog'

/**
 * ConfirmDialog and useConfirm — the drop-in replacement for window.confirm()
 * (decision 10). Same action on confirm, nothing on cancel.
 *
 * Imperative (closest to confirm()):
 *   const confirm = useConfirm()
 *   async function onDelete() {
 *     if (!(await confirm({ title: 'Delete this expense?', description: 'This can’t be undone.', confirmLabel: 'Delete', tone: 'danger' }))) return
 *     …same code as before…
 *   }
 *   Needs <ConfirmProvider> above it — the app shell, auth shell and root
 *   layout already provide one.
 *
 * Declarative:
 *   <ConfirmDialog open={open} onOpenChange={setOpen} title="Cancel booking?" tone="danger"
 *     confirmLabel="Cancel booking" onConfirm={doCancel} />
 *
 * Focus starts on Cancel for danger, on Confirm otherwise. While onConfirm
 * returns a pending promise the button shows a spinner.
 */
export interface ConfirmOptions {
  title: React.ReactNode
  description?: React.ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'default' | 'danger'
}

export interface ConfirmDialogProps extends ConfirmOptions {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void | Promise<unknown>
  onCancel?: () => void
}

export function ConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  onCancel,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'default',
}: ConfirmDialogProps) {
  const [busy, setBusy] = React.useState(false)
  const cancelRef = React.useRef<HTMLButtonElement>(null)
  const confirmRef = React.useRef<HTMLButtonElement>(null)

  async function handleConfirm() {
    try {
      setBusy(true)
      await onConfirm()
      onOpenChange(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(o) => {
        if (busy) return
        if (!o) onCancel?.()
        onOpenChange(o)
      }}
    >
      <AlertDialog.Portal>
        <DialogOverlay />
        <AlertDialog.Content
          role="alertdialog"
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            ;(tone === 'danger' ? cancelRef : confirmRef).current?.focus()
          }}
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 w-full rounded-t-xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl outline-none',
            'data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:duration-200 data-[state=closed]:duration-150',
            'sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:pb-5',
            'sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:fade-in-0 sm:data-[state=open]:zoom-in-[0.97] sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=closed]:fade-out-0',
          )}
        >
          <div className="flex gap-4">
            {tone === 'danger' && (
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-danger-subtle text-danger" aria-hidden="true">
                <AlertTriangle className="size-5" />
              </div>
            )}
            <div className="min-w-0 pt-0.5">
              <AlertDialog.Title className="font-sans text-[17px] font-semibold leading-6 text-text-primary">{title}</AlertDialog.Title>
              {description ? (
                <AlertDialog.Description className="mt-1.5 text-sm text-text-secondary">{description}</AlertDialog.Description>
              ) : (
                <AlertDialog.Description className="sr-only">Confirm or cancel</AlertDialog.Description>
              )}
            </div>
          </div>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button ref={cancelRef} variant="secondary" disabled={busy} onClick={() => { onCancel?.(); onOpenChange(false) }}>
              {cancelLabel}
            </Button>
            <Button ref={confirmRef} variant={tone === 'danger' ? 'danger' : 'primary'} loading={busy} onClick={handleConfirm}>
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>
const ConfirmContext = React.createContext<ConfirmFn | null>(null)

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null)
  const [open, setOpen] = React.useState(false)

  const confirm = React.useCallback<ConfirmFn>(
    (opts) =>
      new Promise<boolean>((resolve) => {
        setState({ ...opts, resolve })
        setOpen(true)
      }),
    [],
  )

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <ConfirmDialog
          {...state}
          open={open}
          onOpenChange={(o) => {
            setOpen(o)
          }}
          onConfirm={() => {
            state.resolve(true)
          }}
          onCancel={() => state.resolve(false)}
        />
      )}
    </ConfirmContext.Provider>
  )
}

/** Promise-based confirm. Falls back to window.confirm if no provider is mounted. */
export function useConfirm(): ConfirmFn {
  const ctx = React.useContext(ConfirmContext)
  return React.useCallback<ConfirmFn>(
    async (opts) => {
      if (ctx) return ctx(opts)
      const text = [opts.title, opts.description].filter((x) => typeof x === 'string').join('\n\n')
      return typeof window !== 'undefined' ? window.confirm(text) : false
    },
    [ctx],
  )
}
