import * as React from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * ListGroup and ListRow — the phone layout for lists and settings, and the
 * phone fallback for tables (inset-grouped, iOS-style but in our palette).
 *
 *   <ListGroup title="Arriving today">
 *     <ListRow href="/bookings/b1" leading={<Avatar name="Ama Owusu"/>}
 *       title="Ama Owusu" subtitle="Room 12 · 3 nights"
 *       trailing={<Money value={45000}/>} meta={<StatusBadge status="confirmed"/>} />
 *   </ListGroup>
 *
 * Rows are 56 px (64 with a subtitle). `href` adds a chevron and makes the
 * row a link; `onClick` makes it a button; `control` puts a Switch or
 * Checkbox on the right instead of the chevron.
 */
export function ListGroup({
  title,
  description,
  action,
  inset = true,
  className,
  children,
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  /** Small link on the right of the title ("See all") */
  action?: React.ReactNode
  /** inset: rounded bordered card · flush: full-bleed with hairlines */
  inset?: boolean
  className?: string
  children: React.ReactNode
}) {
  const id = React.useId()
  return (
    <section aria-labelledby={title ? id : undefined} className={cn('flex flex-col gap-2', className)}>
      {(title || action) && (
        <div className="flex items-end justify-between gap-3 px-1">
          {title && (
            <h2 id={id} className="font-sans text-[13px] font-semibold text-text-secondary">
              {title}
            </h2>
          )}
          {action && <div className="[&_a]:relative [&_a]:after:absolute [&_a]:after:-inset-x-2 [&_a]:after:-inset-y-3.5 [&_a]:after:content-[''] [&_button]:relative [&_button]:after:absolute [&_button]:after:-inset-x-2 [&_button]:after:-inset-y-3.5 [&_button]:after:content-[''] text-[13px]">{action}</div>}
        </div>
      )}
      <ul
        role="list"
        className={cn('divide-y divide-border-muted bg-surface', inset ? 'overflow-hidden rounded-lg border border-border' : 'border-y border-border')}
      >
        {children}
      </ul>
      {description && <p className="px-1 text-[13px] text-text-tertiary">{description}</p>}
    </section>
  )
}

export interface ListRowProps {
  title: React.ReactNode
  subtitle?: React.ReactNode
  leading?: React.ReactNode
  /** Right-aligned value (amount, date, count) */
  trailing?: React.ReactNode
  /** Second line on the right (status badge) */
  meta?: React.ReactNode
  /** Switch/Checkbox in place of the chevron */
  control?: React.ReactNode
  href?: string
  onClick?: () => void
  /** Red title for destructive rows ("Sign out", "Delete") */
  tone?: 'default' | 'danger'
  /** Row-select checkbox, kept outside the row's link in its own 44 px cell */
  select?: React.ReactNode
  className?: string
}

export function ListRow({ title, subtitle, leading, trailing, meta, control, href, onClick, tone, select, className }: ListRowProps) {
  const body = (
    <>
      {leading && <span className="flex shrink-0 items-center text-text-secondary [&>svg]:size-5">{leading}</span>}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('truncate text-[15px] font-medium leading-5 text-text-primary', tone === 'danger' && 'text-danger')}>{title}</span>
        {subtitle && <span className="mt-0.5 truncate text-[13px] leading-[18px] text-text-tertiary">{subtitle}</span>}
      </span>
      {(trailing || meta) && (
        <span className="flex shrink-0 flex-col items-end gap-1 text-right">
          {trailing && <span className="num text-sm font-medium text-text-primary">{trailing}</span>}
          {meta}
        </span>
      )}
      {control}
      {(href || onClick) && !control && <ChevronRight className="size-4 shrink-0 text-text-placeholder" aria-hidden="true" />}
    </>
  )
  const base = cn(
    'flex w-full items-center gap-3 px-4 text-left',
    subtitle ? 'min-h-16 py-2.5' : 'min-h-14 py-2',
    className,
  )
  const interactive = 'transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken focus-visible:outline-offset-[-2px]'
  return (
    <li className={select ? 'flex items-stretch' : undefined}>
      {select && <span className="flex w-11 shrink-0 items-center justify-end">{select}</span>}
      {href ? (
        <Link href={href} className={cn(base, interactive, select && 'min-w-0 flex-1 pl-3')}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={cn(base, interactive)}>
          {body}
        </button>
      ) : (
        <div className={base}>{body}</div>
      )}
    </li>
  )
}
