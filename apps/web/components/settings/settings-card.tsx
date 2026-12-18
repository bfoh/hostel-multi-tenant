import * as React from 'react'
import { cn } from '@/lib/utils'

/**
 * SettingsCard — the frame every settings form sits in (Dub/Render style):
 * a bordered card whose body holds FormSection layout="split" rows, and a
 * footer with a hint on the left and the Save button on the right.
 *
 *   <form onSubmit={…}>
 *     <SettingsCard footer={<Button type="submit">Save</Button>} hint="Shown on invoices">
 *       <FormSection layout="split" title="Contact">…</FormSection>
 *     </SettingsCard>
 *   </form>
 */
export function SettingsCard({
  children,
  footer,
  hint,
  className,
}: {
  children: React.ReactNode
  /** Right side of the footer: usually the Save button */
  footer?: React.ReactNode
  /** Left side of the footer: a short note or the save status */
  hint?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('rounded-lg border border-border bg-surface', className)}>
      <div className="px-4 pt-6 sm:px-6 [&>section:last-child]:pb-6">{children}</div>
      {(footer || hint) && (
        <div className="flex flex-col gap-3 rounded-b-lg border-t border-border-muted bg-surface-raised px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0 text-[13px] text-text-secondary">{hint}</div>
          {footer && <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center [&>*]:w-full sm:[&>*]:w-auto">{footer}</div>}
        </div>
      )}
    </div>
  )
}
