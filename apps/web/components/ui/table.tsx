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
 * Phones: render a <ListGroup> of <ListRow>s instead (see list-row.tsx) —
 *   <div className="hidden md:block"><Table…/></div>
 *   <div className="md:hidden"><ListGroup>…</ListGroup></div>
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
      {toolbar && <div className="border-b border-border-muted px-3 py-2.5 sm:px-4">{toolbar}</div>}
      {children}
      {footer && <div className="border-t border-border-muted px-3 py-2.5 sm:px-4">{footer}</div>}
    </div>
  )
}

export function Table({
  className,
  density = 'default',
  stickyHeader = true,
  caption,
  children,
  ...props
}: React.TableHTMLAttributes<HTMLTableElement> & {
  density?: 'compact' | 'default' | 'comfortable'
  stickyHeader?: boolean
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
        'h-9 whitespace-nowrap bg-surface-raised px-3 align-middle text-xs font-medium text-text-secondary first:pl-4 last:pr-4',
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
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement> & {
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
        'px-3 py-2 align-middle text-text-primary first:pl-4 last:pr-4',
        alignClass[actions ? 'right' : align],
        (numeric || align === 'right') && 'num',
        actions && 'relative z-[1] w-px whitespace-nowrap',
        muted && 'text-text-secondary',
        className,
      )}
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
