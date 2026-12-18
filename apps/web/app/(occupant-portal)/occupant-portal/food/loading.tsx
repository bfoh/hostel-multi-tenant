import { Skeleton } from '@/components/ui/skeleton'

/** Today's menu on a slow connection: section chips and dish rows. */
export default function MenuLoading() {
  return (
    <div role="status" aria-label="Loading menu" className="space-y-6">
      <div className="space-y-2 pt-1">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
      <div className="flex gap-2 overflow-hidden">
        {[20, 26, 18, 24].map((w, i) => (
          <Skeleton key={i} className="h-11 shrink-0 rounded-full" style={{ width: `${w * 4}px` }} />
        ))}
      </div>
      {[3, 2].map((rows, s) => (
        <div key={s} className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <div className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
            {Array.from({ length: rows }).map((_, i) => (
              <div key={i} className="flex gap-3 px-4 py-3.5">
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3.5 w-4/5" />
                  <div className="flex items-center justify-between pt-1">
                    <Skeleton className="h-4 w-16" />
                    <Skeleton className="h-11 w-20 rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  )
}
