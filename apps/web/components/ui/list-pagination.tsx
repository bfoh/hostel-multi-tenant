import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatNumber } from '@/lib/format'

/**
 * ListPagination — link-based pagination for server-rendered lists.
 * Keeps every filter in `params`; page 1 drops ?page.
 *
 *   <ListPagination pathname="/bookings" page={page} pageSize={25} total={count} params={{ q, status }} />
 *
 * `bare` drops the top border/padding when it sits in a TableCard footer.
 */
export function ListPagination({
  pathname,
  page,
  pageSize,
  total,
  params = {},
  bare = false,
}: {
  pathname: string
  page: number
  pageSize: number
  total: number
  params?: Record<string, string | undefined | null>
  bare?: boolean
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (totalPages <= 1) return null

  function href(targetPage: number) {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      if (value) query.set(key, value)
    }
    if (targetPage > 1) query.set('page', String(targetPage))
    const suffix = query.toString()
    return suffix ? `${pathname}?${suffix}` : pathname
  }

  const btn =
    'inline-flex h-10 items-center gap-1 rounded-md border border-border-strong bg-surface px-3 text-sm font-medium text-text-primary transition-colors hover:border-border-input hover:bg-surface-raised md:h-8 md:px-2.5'
  const off = 'inline-flex h-10 items-center gap-1 rounded-md border border-border px-3 text-sm font-medium text-text-disabled md:h-8 md:px-2.5'

  return (
    <nav aria-label="Pagination" className={cn('flex flex-wrap items-center justify-between gap-3', !bare && 'mt-4 border-t border-border pt-4')}>
      <p className="text-[13px] text-text-secondary">
        <span className="num">
          {formatNumber((page - 1) * pageSize + 1)}–{formatNumber(Math.min(page * pageSize, total))}
        </span>{' '}
        of <span className="num">{formatNumber(total)}</span>
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={href(page - 1)} className={btn} rel="prev">
            <ChevronLeft className="size-4" aria-hidden="true" />
            Previous
          </Link>
        ) : (
          <span className={off} aria-disabled="true">
            <ChevronLeft className="size-4" aria-hidden="true" />
            Previous
          </span>
        )}
        <span className="hidden px-1 text-[13px] text-text-secondary sm:inline">
          Page <span className="num">{page}</span> of <span className="num">{totalPages}</span>
        </span>
        {page < totalPages ? (
          <Link href={href(page + 1)} className={btn} rel="next">
            Next
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        ) : (
          <span className={off} aria-disabled="true">
            Next
            <ChevronRight className="size-4" aria-hidden="true" />
          </span>
        )}
      </div>
    </nav>
  )
}
