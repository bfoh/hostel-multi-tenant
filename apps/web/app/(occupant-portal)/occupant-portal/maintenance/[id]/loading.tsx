import { Skeleton } from '@/components/ui/skeleton'

/** One request on a slow connection: status card with progress, then the conversation. */
export default function RequestLoading() {
  return (
    <div role="status" aria-label="Loading request" className="space-y-6">
      <div className="space-y-2 pt-1">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="h-4 w-28" />
      </div>
      <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-3.5 w-48" />
        <div className="grid grid-cols-3 gap-4 pt-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col items-center gap-2">
              <Skeleton className="size-6 rounded-full" />
              <Skeleton className="h-3.5 w-16" />
            </div>
          ))}
        </div>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <div className="space-y-3">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="ml-auto h-12 w-3/5 rounded-2xl" />
        <Skeleton className="h-16 w-2/3 rounded-2xl" />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
