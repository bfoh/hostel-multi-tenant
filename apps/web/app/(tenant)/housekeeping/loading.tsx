import { Skeleton } from '@/components/ui/skeleton'

/** Housekeeping while it loads: the same shape as the page (tiles, three task columns, rooms). */
export default function HousekeepingLoading() {
  return (
    <div role="status" aria-label="Loading housekeeping" className="animate-in fade-in-0 space-y-8 duration-300">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-2 bg-surface p-4">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-6 w-10" />
            <Skeleton className="h-3.5 w-28" />
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <Skeleton className="h-5 w-36" />
        <div className="grid gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, col) => (
            <div key={col} className={col > 0 ? 'hidden rounded-lg bg-surface-sunken p-2 lg:block' : 'rounded-lg bg-surface-sunken p-2'}>
              <Skeleton className="mx-2 mb-3 mt-1 h-4 w-24" />
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="mb-2 flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
                  <Skeleton className="h-6 w-16" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-11 w-full" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <Skeleton className="h-5 w-24" />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
              <Skeleton className="h-5 w-14" />
              <Skeleton className="h-3.5 w-40" />
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
