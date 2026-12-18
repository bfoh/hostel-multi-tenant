import { Skeleton } from '@/components/ui/skeleton'

/** Requests list on a slow connection: title, filter bar, request rows. */
export default function RequestsLoading() {
  return (
    <div role="status" aria-label="Loading requests" className="space-y-4">
      <div className="flex items-end justify-between gap-3 pt-1">
        <div className="space-y-2">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-4 w-40" />
        </div>
        <Skeleton className="h-11 w-40 rounded-full" />
      </div>
      <Skeleton className="h-11 w-full rounded-lg" />
      <div className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-start gap-3 px-4 py-3.5">
            <Skeleton className="size-5 rounded-md" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-3.5 w-2/5" />
            </div>
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
