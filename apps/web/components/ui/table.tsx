import * as React from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Table primitives — server-component safe (no hooks), for list pages that
 * render on the server. For client-side sorting/selection use <DataTable>.
 *
 *   <TableCard toolbar={<FilterBar…/>} footer={<ListPagination…/>}>
 *     <Table>
 *       <THead>
 *         <TR><TH>Guest</TH><TH sort={{ href: '?sort=total', dir: 'desc' }} align="right">Total</TH><TH><span className="sr-only">Actions</span></TH></TR>
 *       </THead>
 *       <TBody>
 *         {rows.map(r => <TR key={r.id} href={`/bookings/${r.id}`}><TD>…</TD><TD align="right"><Money value={r.total}/></TD><TD actions>…</TD></TR>)}
 *       </TBody>
 *       <TFoot><TR><TD>Total</TD><TD align="right"><Money value={sum}/></TD><TD/></TR></TFoot>
 *     </Table>
 *     <TableEmpty …/>   (instead of the table when there are no rows)
 *   </TableCard>
 *
 * Phones (below 640 px) — tables stack by default: each row becomes a block,
 * the first cell is its title, and every other cell shows its `label`:
 *   <TD label="Due">15 Dec 2026</TD>  →  "Due ........ 15 Dec 2026"
 * Give every cell after the first a `label` (usually the column header).
 * Row actions move to the top-right corner. Pass `stack={false}` only for
 * tables that are genuinely readable when scrolled sideways (rare).
 * For a richer phone layout you can still render a <ListGroup> instead.
 *
 * Header 36 px, 12/500 sentence case; rows 48 px (density="compact" 40,
 * "comfortable" 56). Numbers: align="right" gives even-width digits.
 */

export function TableCard({
  toolbar,
  footer,
  className,
  children,
}: {
  toolbar?: React.ReactNode
  footer?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('overflow-hidden rounded-lg border border-border bg-surface', className)}>
      {toolbar && <div className="border-b border-border-muted px-4 py-2.5 sm:px-5">{toolbar}</div>}
      {children}
      {footer && <div className="border-t border-border-muted px-4 py-2.5 sm:px-5">{footer}</div>}
    </div>
  )
}

export function Table({
  className,
  density = 'default',
  stickyHeader = true,
  caption,
  stack = true,
  children,
  ...props
}: React.TableHTMLAttributes<HTMLTableElement> & {
  density?: 'compact' | 'default' | 'comfortable'
  stickyHeader?: boolean
  /** Stack rows below 640 px (default true). Cells use their `label`. */
  stack?: boolean
  /** Screen-reader caption describing the table */
  caption?: string
}) {
  return (
    <div className="relative w-full overflow-x-auto">
      <table
        className={cn(
          'w-full caption-bottom border-collapse text-sm',
          density === 'compact' ? '[&_tbody_td]:h-10' : density === 'comfortable' ? '[&_tbody_td]:h-14' : '[&_tbody_td]:h-12',
          stickyHeader && '[&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-10',
          stack && STACK,
          className,
        )}
        {...props}
      >
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  )
}

// Phone stacking (below 640 px). Kept as one string so every table behaves the same.
const STACK = [
  'max-sm:block max-sm:[&_thead]:hidden max-sm:[&_tbody]:block max-sm:[&_tfoot]:block',
  'max-sm:[&_tr]:relative max-sm:[&_tr]:flex max-sm:[&_tr]:flex-col max-sm:[&_tr]:gap-1 max-sm:[&_tr]:px-4 max-sm:[&_tr]:py-3',
  'max-sm:[&_td]:flex max-sm:[&_td]:h-auto max-sm:[&_td]:min-h-0 max-sm:[&_td]:items-baseline max-sm:[&_td]:justify-between max-sm:[&_td]:gap-3 max-sm:[&_td]:whitespace-normal max-sm:[&_td]:p-0 max-sm:[&_td]:text-right',
  'max-sm:[&_tbody_td]:h-auto max-sm:[&_td:empty]:hidden',
  // beat the cells' own first:/last: padding (same specificity + one element)
  'max-sm:[&_td:first-child]:pl-0 max-sm:[&_td:last-child]:pr-0',
  // first cell = the row title, left-aligned and a touch stronger
  'max-sm:[&_td:first-child]:justify-start max-sm:[&_td:first-child]:pr-10 max-sm:[&_td:first-child]:text-left max-sm:[&_td:first-child]:font-medium',
  // labelled cells: label on the left, value on the right
  'max-sm:[&_td[data-label]]:before:shrink-0 max-sm:[&_td[data-label]]:before:text-left max-sm:[&_td[data-label]]:before:font-normal max-sm:[&_td[data-label]]:before:text-text-secondary max-sm:[&_td[data-label]]:before:content-[attr(data-label)]',
  // unlabelled cells after the first just flow left
  'max-sm:[&_td:not([data-label]):not(:first-child)]:justify-start max-sm:[&_td:not([data-label]):not(:first-child)]:text-left',
  // row actions: top-right corner of the row
  'max-sm:[&_td[data-actions]]:absolute max-sm:[&_td[data-actions]]:right-2 max-sm:[&_td[data-actions]]:top-1.5 max-sm:[&_td[data-actions]]:w-auto',
].join(' ')

export function THead({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn('[&_tr]:border-b [&_tr]:border-border', className)} {...props} />
}

export function TBody({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn('[&_tr:last-child]:border-0', className)} {...props} />
}

export function TFoot({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tfoot className={cn('border-t border-border bg-surface-raised font-semibold [&_td]:text-text-primary', className)} {...props} />
}

/**
 * Row. `href` makes the whole row clickable (the first cell gets a real
 * link for keyboard and screen-reader users; the rest of the row is a
 * mouse convenience). `selected` tints it.
 */
export function TR({
  className,
  href,
  selected,
  children,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement> & { href?: string; selected?: boolean }) {
  return (
    <tr
      className={cn(
        'border-b border-border-muted transition-colors duration-fast',
        href && 'relative cursor-pointer hover:bg-surface-raised [&>td:first-child_a]:after:absolute [&>td:first-child_a]:after:inset-0 [&>td:first-child_a]:after:content-[""]',
        !href && 'hover:bg-surface-raised/60',
        selected && 'bg-brand-subtle/60 hover:bg-brand-subtle',
        className,
      )}
      aria-selected={selected || undefined}
      {...props}
    >
      {children}
    </tr>
  )
}

const alignClass = { left: 'text-left', right: 'text-right', center: 'text-center' }

export function TH({
  className,
  align = 'left',
  sort,
  children,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement> & {
  align?: 'left' | 'right' | 'center'
  /** Server sorting: link to toggle and the current direction (undefined = not sorted by this) */
  sort?: { href: string; dir?: 'asc' | 'desc' }
}) {
  const content = sort ? (
    <Link
      href={sort.href}
      className={cn('-mx-1 inline-flex items-center gap-1 rounded px-1 hover:text-text-primary', align === 'right' && 'flex-row-reverse')}
    >
      {children}
      {sort.dir === 'asc' ? (
        <ArrowUp className="size-3.5" aria-hidden="true" />
      ) : sort.dir === 'desc' ? (
        <ArrowDown className="size-3.5" aria-hidden="true" />
      ) : (
        <ChevronsUpDown className="size-3.5 opacity-50" aria-hidden="true" />
      )}
    </Link>
  ) : (
    children
  )
  return (
    <th
      scope="col"
      aria-sort={sort?.dir === 'asc' ? 'ascending' : sort?.dir === 'desc' ? 'descending' : undefined}
      className={cn(
        'h-9 whitespace-nowrap bg-surface-raised px-3 align-middle text-xs font-medium text-text-secondary first:pl-4 last:pr-4 sm:first:pl-5 sm:last:pr-5',
        alignClass[align],
        className,
      )}
      {...props}
    >
      {content}
    </th>
  )
}

export function TD({
  className,
  align = 'left',
  numeric,
  actions,
  muted,
  label,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement> & {
  /** Column name shown before the value when the table stacks on phones */
  label?: string
  align?: 'left' | 'right' | 'center'
  /** Even-width digits, no wrap (implied by align="right") */
  numeric?: boolean
  /** Row-actions cell: right-aligned, sits above the row link */
  actions?: boolean
  muted?: boolean
}) {
  return (
    <td
      className={cn(
        'px-3 py-2 align-middle text-text-primary first:pl-4 last:pr-4 sm:first:pl-5 sm:last:pr-5',
        alignClass[actions ? 'right' : align],
        (numeric || align === 'right') && 'num',
        actions && 'relative z-[1] w-px whitespace-nowrap',
        muted && 'text-text-secondary',
        className,
      )}
      data-label={label || undefined}
      data-actions={actions || undefined}
      {...props}
    />
  )
}

/** Link for the first cell of a clickable row (covers the whole row). */
export function RowLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn('font-medium text-text-primary hover:underline underline-offset-4 focus-visible:outline-offset-[-2px]', className)}>
      {children}
    </Link>
  )
}

/** Full-width message row inside <TBody> (no results for a filter). */
export function TableMessageRow({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center text-sm text-text-secondary">
        {children}
      </td>
    </tr>
  )
}
