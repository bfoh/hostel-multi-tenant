import { Skeleton } from '@/components/ui/skeleton'

/**
 * Shown while a portal page loads on a slow connection: the same shape as
 * the page (title, a summary card, a list), so nothing jumps when it lands.
 */
export default function PortalLoading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-6">
      <div className="space-y-2 pt-1">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
      <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-3.5 w-56 max-w-full" />
        <Skeleton className="mt-2 h-12 w-full rounded-full" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <div className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3.5">
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3.5 w-3/5" />
              </div>
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
