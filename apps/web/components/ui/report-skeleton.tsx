import { Skeleton, SkeletonRows } from '@/components/ui/feedback'

/**
 * Loading placeholder for report-style pages (use it in loading.tsx): title,
 * an optional stat strip, an optional chart panel and a table. It matches the
 * real layout so nothing jumps when the page arrives.
 *
 *   export default function Loading() { return <ReportSkeleton stats={4} chart rows={8} /> }
 */
export function ReportSkeleton({
  stats = 3,
  chart = false,
  rows = 8,
  columns = 3,
}: {
  stats?: number
  chart?: boolean
  rows?: number
  columns?: number
}) {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      {stats > 0 && (
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-4">
          {Array.from({ length: stats }).map((_, i) => (
            <div key={i} className="flex flex-col gap-2 bg-surface px-4 py-4 sm:px-5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-6 w-32" />
            </div>
          ))}
        </div>
      )}
      {chart && (
        <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 sm:p-5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-48 w-full" />
        </div>
      )}
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="h-9 border-b border-border bg-surface-raised" />
        <SkeletonRows rows={rows} columns={columns} />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
