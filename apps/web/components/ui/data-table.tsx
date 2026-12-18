'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Checkbox, CheckboxField } from './checkbox'
import { Button } from './button'
import { EmptyState, ErrorState, SkeletonRows } from './feedback'
import { ListGroup, ListRow } from './list-row'

/**
 * DataTable — client table with sorting, selection with a bulk-action
 * bar, row actions, totals and empty/loading/error states. On phones it
 * becomes a list of rows (you choose which columns make the row).
 *
 *   <DataTable
 *     rows={expenses}
 *     getRowId={(r) => r.id}
 *     columns={[
 *       { id: 'date', header: 'Date', cell: (r) => formatDate(r.date), sortValue: (r) => r.date },
 *       { id: 'desc', header: 'Description', cell: (r) => r.description },
 *       { id: 'amount', header: 'Amount', align: 'right', cell: (r) => <Money value={r.amount}/>, sortValue: (r) => r.amount,
 *         footer: <Money value={total}/> },
 *     ]}
 *     rowHref={(r) => `/accounting/expenses/${r.id}`}
 *     rowActions={(r) => <RowMenu …/>}
 *     selectable bulkActions={(ids, clear) => <Button variant="danger" size="sm" onClick={…}>Delete {ids.length}</Button>}
 *     mobile={{ title: (r) => r.description, subtitle: (r) => formatDate(r.date), trailing: (r) => <Money value={r.amount}/> }}
 *     empty={{ title: 'No expenses yet', description: '…', action: <Button>Log expense</Button> }}
 *     toolbar={<FilterBar…/>} footer={<ListPagination…/>}
 *   />
 *
 * Sorting is client-side over `rows` unless you pass `sort`/`onSortChange`
 * (then you sort, e.g. via the URL). Server-rendered pages that can't pass
 * functions should use the Table primitives in table.tsx instead.
 */

export interface DataTableColumn<T> {
  id: string
  header: React.ReactNode
  cell: (row: T) => React.ReactNode
  align?: 'left' | 'right' | 'center'
  /** Enables sorting on this column */
  sortValue?: (row: T) => string | number | null | undefined
  /** Totals row cell */
  footer?: React.ReactNode
  /** e.g. "w-32" or "min-w-[200px]" */
  className?: string
  /** Hide below 1024 px (still shown on the phone row if you map it) */
  hideBelowLg?: boolean
}

export interface DataTableProps<T> {
  rows: T[]
  columns: DataTableColumn<T>[]
  getRowId: (row: T) => string
  rowHref?: (row: T) => string | undefined
  rowActions?: (row: T) => React.ReactNode
  selectable?: boolean
  bulkActions?: (selectedIds: string[], clear: () => void) => React.ReactNode
  /** Controlled sort */
  sort?: { id: string; dir: 'asc' | 'desc' } | null
  onSortChange?: (sort: { id: string; dir: 'asc' | 'desc' } | null) => void
  defaultSort?: { id: string; dir: 'asc' | 'desc' }
  loading?: boolean
  error?: React.ReactNode
  onRetry?: () => void
  empty?: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; icon?: React.ReactNode }
  mobile?: {
    title: (row: T) => React.ReactNode
    subtitle?: (row: T) => React.ReactNode
    trailing?: (row: T) => React.ReactNode
    meta?: (row: T) => React.ReactNode
    leading?: (row: T) => React.ReactNode
  }
  toolbar?: React.ReactNode
  footer?: React.ReactNode
  density?: 'compact' | 'default' | 'comfortable'
  caption?: string
  /** Sticky first column for wide tables */
  stickyFirstColumn?: boolean
  className?: string
}

export function DataTable<T>({
  rows,
  columns,
  getRowId,
  rowHref,
  rowActions,
  selectable,
  bulkActions,
  sort: sortProp,
  onSortChange,
  defaultSort,
  loading,
  error,
  onRetry,
  empty,
  mobile,
  toolbar,
  footer,
  density = 'default',
  caption,
  stickyFirstColumn,
  className,
}: DataTableProps<T>) {
  const router = useRouter()
  const [innerSort, setInnerSort] = React.useState<{ id: string; dir: 'asc' | 'desc' } | null>(defaultSort ?? null)
  const sort = sortProp !== undefined ? sortProp : innerSort
  const [selected, setSelected] = React.useState<Set<string>>(new Set())

  const sorted = React.useMemo(() => {
    if (!sort || onSortChange) return rows
    const col = columns.find((c) => c.id === sort.id)
    if (!col?.sortValue) return rows
    const get = col.sortValue
    return [...rows].sort((a, b) => {
      const va = get(a)
      const vb = get(b)
      if (va == null && vb == null) return 0
      if (va == null) return 1
      if (vb == null) return -1
      const r = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'en-GB', { numeric: true })
      return sort.dir === 'asc' ? r : -r
    })
  }, [rows, sort, columns, onSortChange])

  function toggleSort(id: string) {
    const next = !sort || sort.id !== id ? { id, dir: 'asc' as const } : sort.dir === 'asc' ? { id, dir: 'desc' as const } : null
    if (onSortChange) onSortChange(next)
    else setInnerSort(next)
  }

  const ids = sorted.map(getRowId)
  const allOn = ids.length > 0 && ids.every((id) => selected.has(id))
  const someOn = ids.some((id) => selected.has(id))
  const clear = () => setSelected(new Set())
  const hasFooter = columns.some((c) => c.footer !== undefined)
  const rowH = density === 'compact' ? 'h-10' : density === 'comfortable' ? 'h-14' : 'h-12'
  const align = (a?: string) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left')

  let body: React.ReactNode
  if (error) {
    body = (
      <ErrorState
        title="Couldn’t load this list"
        description={typeof error === 'string' ? error : 'Something went wrong. Try again in a moment.'}
        retry={onRetry ? <Button variant="secondary" onClick={onRetry}>Try again</Button> : undefined}
      />
    )
  } else if (loading) {
    body = <SkeletonRows rows={6} columns={Math.min(5, columns.length)} />
  } else if (sorted.length === 0) {
    body = <EmptyState size="sm" icon={empty?.icon} title={empty?.title ?? 'Nothing here yet'} description={empty?.description} action={empty?.action} />
  }

  return (
    <div className={cn('overflow-hidden rounded-lg border border-border bg-surface', className)}>
      {toolbar && <div className="border-b border-border-muted px-3 py-2.5 sm:px-4">{toolbar}</div>}

      {selectable && someOn && bulkActions && (
        <div className="flex items-center justify-between gap-3 border-b border-brand/20 bg-brand-subtle px-4 py-2" role="region" aria-label="Bulk actions">
          <span className="text-sm font-medium text-brand">
            <span className="num">{selected.size}</span> selected
          </span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={clear}>
              Clear
            </Button>
            {bulkActions([...selected], clear)}
          </div>
        </div>
      )}

      {body ?? (
        <>
          {/* Desktop / tablet table */}
          <div className={cn('relative w-full overflow-x-auto', mobile && 'hidden md:block')}>
            <table className="w-full border-collapse text-sm">
              {caption && <caption className="sr-only">{caption}</caption>}
              <thead>
                <tr className="border-b border-border">
                  {selectable && (
                    <th scope="col" className="h-9 w-10 bg-surface-raised pl-4 pr-1">
                      <Checkbox
                        aria-label={allOn ? 'Deselect all rows' : 'Select all rows'}
                        checked={allOn ? true : someOn ? 'indeterminate' : false}
                        onCheckedChange={() => setSelected(allOn ? new Set() : new Set(ids))}
                      />
                    </th>
                  )}
                  {columns.map((c, i) => {
                    const sorted = sort?.id === c.id ? sort.dir : undefined
                    return (
                      <th
                        key={c.id}
                        scope="col"
                        aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                        className={cn(
                          'h-9 whitespace-nowrap bg-surface-raised px-3 text-xs font-medium text-text-secondary first:pl-4 last:pr-4',
                          align(c.align),
                          c.hideBelowLg && 'hidden lg:table-cell',
                          stickyFirstColumn && i === 0 && 'sticky left-0 z-[2]',
                          c.className,
                        )}
                      >
                        {c.sortValue ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(c.id)}
                            className={cn('-mx-1 inline-flex items-center gap-1 rounded px-1 hover:text-text-primary', c.align === 'right' && 'flex-row-reverse')}
                          >
                            {c.header}
                            {sorted === 'asc' ? (
                              <ArrowUp className="size-3.5" aria-hidden="true" />
                            ) : sorted === 'desc' ? (
                              <ArrowDown className="size-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronsUpDown className="size-3.5 opacity-50" aria-hidden="true" />
                            )}
                          </button>
                        ) : (
                          c.header
                        )}
                      </th>
                    )
                  })}
                  {rowActions && (
                    <th scope="col" className="h-9 w-px bg-surface-raised pr-4">
                      <span className="sr-only">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {sorted.map((row) => {
                  const id = getRowId(row)
                  const href = rowHref?.(row)
                  const isSel = selected.has(id)
                  return (
                    <tr
                      key={id}
                      aria-selected={selectable ? isSel : undefined}
                      onClick={
                        href
                          ? (e) => {
                              const t = e.target as HTMLElement
                              if (t.closest('a,button,input,label,[role=menuitem],[role=checkbox]')) return
                              router.push(href)
                            }
                          : undefined
                      }
                      className={cn(
                        'border-b border-border-muted transition-colors duration-fast last:border-0',
                        href ? 'cursor-pointer hover:bg-surface-raised' : 'hover:bg-surface-raised/60',
                        isSel && 'bg-brand-subtle/60 hover:bg-brand-subtle',
                      )}
                    >
                      {selectable && (
                        <td className={cn('w-10 pl-4 pr-1', rowH)}>
                          <Checkbox
                            aria-label="Select row"
                            checked={isSel}
                            onCheckedChange={(v) => {
                              const n = new Set(selected)
                              if (v) n.add(id)
                              else n.delete(id)
                              setSelected(n)
                            }}
                          />
                        </td>
                      )}
                      {columns.map((c, i) => (
                        <td
                          key={c.id}
                          className={cn(
                            'px-3 py-2 align-middle text-text-primary first:pl-4 last:pr-4',
                            rowH,
                            align(c.align),
                            c.align === 'right' && 'num',
                            c.hideBelowLg && 'hidden lg:table-cell',
                            stickyFirstColumn && i === 0 && 'sticky left-0 z-[1] bg-surface',
                            c.className,
                          )}
                        >
                          {i === 0 && href ? (
                            <a href={href} onClick={(e) => { e.preventDefault(); router.push(href) }} className="font-medium hover:underline underline-offset-4">
                              {c.cell(row)}
                            </a>
                          ) : (
                            c.cell(row)
                          )}
                        </td>
                      ))}
                      {rowActions && <td className={cn('w-px whitespace-nowrap pl-2 pr-4 text-right', rowH)}>{rowActions(row)}</td>}
                    </tr>
                  )
                })}
              </tbody>
              {hasFooter && (
                <tfoot>
                  <tr className="border-t border-border bg-surface-raised">
                    {selectable && <td />}
                    {columns.map((c) => (
                      <td
                        key={c.id}
                        className={cn(
                          'h-11 px-3 font-semibold text-text-primary first:pl-4 last:pr-4',
                          align(c.align),
                          c.align === 'right' && 'num',
                          c.hideBelowLg && 'hidden lg:table-cell',
                        )}
                      >
                        {c.footer}
                      </td>
                    ))}
                    {rowActions && <td />}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Phone list */}
          {mobile && (
            <div className="md:hidden">
              {selectable && (
                <div className="border-b border-border-muted px-4">
                  <CheckboxField
                    label={allOn ? 'Deselect all' : 'Select all'}
                    checked={allOn ? true : someOn ? 'indeterminate' : false}
                    onCheckedChange={() => setSelected(allOn ? new Set() : new Set(ids))}
                  />
                </div>
              )}
              <ListGroup inset={false} className="[&>ul]:border-0">
                {sorted.map((row) => (
                  <ListRow
                    key={getRowId(row)}
                    select={
                      selectable ? (
                        <Checkbox
                          aria-label="Select row"
                          checked={selected.has(getRowId(row))}
                          onCheckedChange={(v) => {
                            const id = getRowId(row)
                            setSelected((s) => {
                              const n = new Set(s)
                              if (v) n.add(id)
                              else n.delete(id)
                              return n
                            })
                          }}
                        />
                      ) : undefined
                    }
                    href={rowHref?.(row)}
                    leading={mobile.leading?.(row)}
                    title={mobile.title(row)}
                    subtitle={mobile.subtitle?.(row)}
                    trailing={mobile.trailing?.(row)}
                    meta={mobile.meta?.(row)}
                  />
                ))}
              </ListGroup>
              {hasFooter && (
                <div className="flex items-center justify-between border-t border-border bg-surface-raised px-4 py-3 text-sm font-semibold">
                  <span>Total</span>
                  <span className="num">{columns.find((c) => c.align === 'right' && c.footer !== undefined)?.footer}</span>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {footer && <div className="border-t border-border-muted px-3 py-2.5 sm:px-4">{footer}</div>}
      <span className="sr-only" aria-live="polite">
        {selectable && selected.size > 0 ? `${selected.size} selected` : ''}
      </span>
    </div>
  )
}
