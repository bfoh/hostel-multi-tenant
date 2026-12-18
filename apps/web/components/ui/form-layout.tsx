import * as React from 'react'
import { cn } from '@/lib/utils'

/**
 * Form layout pieces.
 *
 *   <FormPage>                 max 720 px (1040 with an aside), left-aligned with the page header
 *     <FormSection title="Guest" description="Who is staying">
 *       <FormGrid>  <Field…/> <Field…/>  </FormGrid>
 *     </FormSection>
 *     <FormFooter>
 *       <Button variant="secondary">Cancel</Button><Button type="submit">Save booking</Button>
 *     </FormFooter>
 *   </FormPage>
 *
 *   <FormSection title="Profile" footer={<Button size="sm" type="submit">Save</Button>}>   per-section save (settings)
 *
 * FormSection puts its title/description in a 240 px left column on wide
 * screens (layout="split") or above the fields (layout="stack", default
 * inside dialogs and narrow pages). FormFooter sticks to the bottom of the
 * viewport on long forms so Save is always reachable.
 */

export function FormPage({ className, aside, children }: { className?: string; aside?: React.ReactNode; children: React.ReactNode }) {
  // Page-width rule: forms and reading pages are 720 px, left-aligned with the page header (never centred)
  if (!aside) return <div className={cn('w-full max-w-form', className)}>{children}</div>
  return (
    <div className={cn('grid w-full max-w-[65rem] gap-6 xl:grid-cols-[minmax(0,1fr)_320px]', className)}>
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
  footer,
  className,
  children,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  layout?: 'stack' | 'split'
  /** Right side of the section header (stack layout) */
  actions?: React.ReactNode
  /**
   * Bottom bar of the section: a per-section Save on settings pages
   * (`<Button size="sm" type="submit">Save</Button>`), right-aligned, with
   * an optional hint first ("Last saved 2 min ago"). Not sticky; for a
   * whole-page Save use FormFooter.
   */
  footer?: React.ReactNode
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
        <div className="flex min-w-0 flex-col gap-4">
          {children}
          {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-muted pt-4">{footer}</div>}
        </div>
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
      {footer && (
        <div className="flex flex-wrap items-center justify-end gap-2 rounded-b-lg border-t border-border-muted bg-canvas px-4 py-3 sm:px-5">
          {footer}
        </div>
      )}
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
      data-sticky-footer={sticky ? '' : undefined}
      className={cn(
        // A flat bar the form's width: top hairline only, solid page colour (nothing shows through),
        // flush with the bottom edge. It stays in the flow, so the last field is never hidden under it,
        // and the scroller's scroll-padding keeps focused fields clear of it. The hint sits above the buttons on phones.
        'z-20 -mx-4 mt-6 flex flex-col gap-2 border-t border-border bg-background px-4 py-3 sm:mx-0 sm:flex-row sm:items-center sm:justify-between sm:px-0',
        // Sticky: a clear top edge (hairline plus a soft upward shadow) so content passing under it reads as covered, not sliced
        sticky && 'sticky bottom-[calc(var(--tabbar-offset,0px)+env(safe-area-inset-bottom))] border-border-strong shadow-[0_-6px_12px_-10px_rgb(0_0_0/0.18)] sm:bottom-0',
        className,
      )}
    >
      {start ? <div className="flex items-center gap-2 text-[13px] text-text-secondary">{start}</div> : <span className="hidden sm:block" />}
      {/* Phones: side by side in DOM order (secondary first, primary last, on the right and twice as wide) */}
      <div className="flex flex-row gap-2 sm:items-center [&>*]:min-w-0 [&>*]:flex-1 [&>*:last-child:not(:first-child)]:flex-[2] sm:[&>*]:flex-none sm:[&>*:last-child:not(:first-child)]:flex-none">{children}</div>
    </div>
  )
}
