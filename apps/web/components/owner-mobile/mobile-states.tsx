'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorState, Skeleton } from '@/components/ui/feedback'

/**
 * Loading and error states for the owner and staff phone apps. Both sit
 * inside the shell, so the header and tab bar keep working.
 */
export function MobilePageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-56" />
      </div>
      <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-surface">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col gap-2 px-4 py-3.5 shadow-[inset_-1px_-1px_0_hsl(var(--color-border))]">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-3.5 w-16" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3.5 w-24" />
        <div className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex min-h-16 items-center gap-3 px-4">
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3.5 w-48" />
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

export function MobilePageError({
  error,
  reset,
  homeHref,
}: {
  error: Error & { digest?: string }
  reset: () => void
  homeHref: string
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="rounded-lg border border-border bg-surface">
      <ErrorState
        title="This page didn’t load"
        description="Check your connection and try again. Your data is safe."
        reference={error.digest}
        retry={
          <div className="flex flex-col items-center gap-2">
            <Button onClick={reset} leadingIcon={<RefreshCw />} className="min-w-40">
              Try again
            </Button>
            <Button asChild variant="ghost" className="min-w-40">
              <Link href={homeHref}>Back to Today</Link>
            </Button>
          </div>
        }
      />
    </div>
  )
}
