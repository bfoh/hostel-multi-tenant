import { Skeleton, SkeletonRows } from '@/components/ui/feedback'

/**
 * Loading placeholder for the money list pages (invoices, payments,
 * staff, payroll, assets): title, optional stat strip, tabs and a table.
 * Shaped like the real page so nothing jumps when data arrives.
 */
export function ListPageLoading({
  label,
  stats = 0,
  rows = 8,
  columns = 5,
  tabs = true,
}: {
  label: string
  stats?: number
  rows?: number
  columns?: number
  tabs?: boolean
}) {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label={`Loading ${label}`}>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      {stats > 0 && (
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-4">
          {Array.from({ length: stats }).map((_, i) => (
            <div key={i} className="flex flex-col gap-2 bg-surface px-5 py-4">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-6 w-32" />
            </div>
          ))}
        </div>
      )}
      {tabs && (
        <div className="flex gap-4">
          {[56, 64, 72, 48].map((w, i) => (
            <Skeleton key={i} className="h-5" style={{ width: w }} />
          ))}
        </div>
      )}
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="h-9 border-b border-border bg-surface-raised" />
        <SkeletonRows rows={rows} columns={columns} />
      </div>
      <span className="sr-only">Loading {label}…</span>
    </div>
  )
}
