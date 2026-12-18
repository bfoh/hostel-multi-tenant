import { Skeleton } from '@/components/ui/skeleton'

/** Your order on a slow connection: item lines, total, payment choices. */
export default function CartLoading() {
  return (
    <div role="status" aria-label="Loading your order" className="space-y-6">
      <div className="space-y-2 pt-1">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        {[0, 1].map((i) => (
          <div key={i} className="flex items-center gap-3 border-b border-border-muted px-4 py-3.5">
            <Skeleton className="h-4 w-6" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3.5 w-24" />
            </div>
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
        <div className="flex justify-between bg-surface-raised px-4 py-3">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-5 w-20" />
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Skeleton className="h-24 rounded-lg" />
        <Skeleton className="h-24 rounded-lg" />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
