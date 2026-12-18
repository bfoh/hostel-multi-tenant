import { Skeleton } from '@/components/ui/skeleton'

/** Report form on a slow connection: category chips, two fields, photo tiles. */
export default function ReportLoading() {
  return (
    <div role="status" aria-label="Loading form" className="space-y-7">
      <div className="space-y-2 pt-1">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-7 w-48" />
      </div>
      <div className="space-y-3">
        <Skeleton className="h-4 w-36" />
        <div className="flex flex-wrap gap-2">
          {[24, 28, 36, 26, 30, 22].map((w, i) => (
            <Skeleton key={i} className="h-11 rounded-full" style={{ width: `${w * 4}px` }} />
          ))}
        </div>
      </div>
      {[0, 1].map((i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className={i ? 'h-24 w-full rounded-md' : 'h-11 w-full rounded-md'} />
        </div>
      ))}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        <Skeleton className="aspect-square h-auto rounded-lg" />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
