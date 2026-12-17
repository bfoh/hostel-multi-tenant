import * as React from 'react'
import { cn } from '@/lib/utils'

/**
 * Form layout pieces.
 *
 *   <FormPage>                                   max 720 px, or 1040 with an aside
 *     <FormSection title="Guest" description="Who is staying">
 *       <FormGrid>  <Field…/> <Field…/>  </FormGrid>
 *     </FormSection>
 *     <FormFooter>
 *       <Button variant="secondary">Cancel</Button><Button type="submit">Save booking</Button>
 *     </FormFooter>
 *   </FormPage>
 *
 * FormSection puts its title/description in a 240 px left column on wide
 * screens (layout="split") or above the fields (layout="stack", default
 * inside dialogs and narrow pages). FormFooter sticks to the bottom of the
 * viewport on long forms so Save is always reachable.
 */

export function FormPage({ className, aside, children }: { className?: string; aside?: React.ReactNode; children: React.ReactNode }) {
  if (!aside) return <div className={cn('mx-auto w-full max-w-form', className)}>{children}</div>
  return (
    <div className={cn('mx-auto grid w-full max-w-[65rem] gap-6 xl:grid-cols-[minmax(0,1fr)_320px]', className)}>
      <div className="min-w-0">{children}</div>
      <aside className="min-w-0 xl:sticky xl:top-[calc(var(--header-h)+1.5rem)] xl:self-start">{aside}</aside>
    </div>
  )
}

export function FormSection({
  title,
  description,
  layout = 'stack',
  actions,
  className,
  children,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  layout?: 'stack' | 'split'
  /** Right side of the section header (stack layout) */
  actions?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  const id = React.useId()
  if (layout === 'split') {
    return (
      <section
        aria-labelledby={id}
        className={cn('grid gap-4 border-b border-border-muted py-8 first:pt-0 last:border-0 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10', className)}
      >
        <div>
          <h2 id={id} className="text-[15px] font-semibold text-text-primary">
            {title}
          </h2>
          {description && <p className="mt-1 text-[13px] leading-[18px] text-text-tertiary">{description}</p>}
        </div>
        <div className="flex min-w-0 flex-col gap-4">{children}</div>
      </section>
    )
  }
  return (
    <section aria-labelledby={id} className={cn('rounded-lg border border-border bg-surface', className)}>
      <div className="flex items-start justify-between gap-4 border-b border-border-muted px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <h2 id={id} className="text-[15px] font-semibold text-text-primary">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-[13px] leading-[18px] text-text-tertiary">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      <div className="flex flex-col gap-4 p-4 sm:p-5">{children}</div>
    </section>
  )
}

/** Two columns on ≥640 px, one on phones. `full` children span both. */
export function FormGrid({ className, columns = 2, children }: { className?: string; columns?: 2 | 3; children: React.ReactNode }) {
  return (
    <div className={cn('grid grid-cols-1 gap-4', columns === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3', className)}>{children}</div>
  )
}

export function FormFooter({
  sticky = true,
  className,
  start,
  children,
}: {
  sticky?: boolean
  className?: string
  /** Left side: e.g. a "Delete" button or "Unsaved changes" hint */
  start?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        'z-20 -mx-4 mt-6 flex flex-col-reverse gap-2 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-surface/85 sm:mx-0 sm:flex-row sm:items-center sm:justify-between sm:rounded-lg sm:border sm:px-4',
        sticky && 'sticky bottom-[calc(var(--tabbar-offset,0px)+env(safe-area-inset-bottom))] sm:bottom-4',
        className,
      )}
    >
      <div className="flex items-center gap-2 text-[13px] text-text-tertiary">{start}</div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center [&>*]:w-full sm:[&>*]:w-auto">{children}</div>
    </div>
  )
}
