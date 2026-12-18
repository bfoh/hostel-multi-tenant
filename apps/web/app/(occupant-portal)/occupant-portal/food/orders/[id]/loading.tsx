import { Skeleton } from '@/components/ui/skeleton'

/** One food order on a slow connection: status with progress, then items. */
export default function OrderLoading() {
  return (
    <div role="status" aria-label="Loading order" className="space-y-4">
      <div className="space-y-2 pt-1">
        <Skeleton className="h-4 w-14" />
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="space-y-4 rounded-xl border border-border bg-surface p-4">
        <div className="flex justify-between gap-3">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>
          <Skeleton className="h-5 w-20" />
        </div>
        <div className="grid grid-cols-4 gap-2 pt-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col items-center gap-2">
              <Skeleton className="size-6 rounded-full" />
              <Skeleton className="h-3.5 w-12" />
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
        <Skeleton className="h-3.5 w-12" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
