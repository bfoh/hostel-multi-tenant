'use client'

import Link from 'next/link'
import { ErrorState } from '@/components/ui/error-state'

/**
 * A page that didn't load (often a dropped connection). Offers a retry
 * and a way home rather than a blank screen.
 */
export default function PortalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-xl border border-border bg-surface">
      <ErrorState
        title="This page didn’t load"
        description="Check your connection and try again. Your payments and requests are safe."
        reference={error.digest}
        retry={
          <div className="flex flex-col items-center gap-2 sm:flex-row">
            <button type="button" onClick={reset} className="prop-btn prop-btn-sm prop-ring px-5">
              Try again
            </button>
            <Link
              href="/occupant-portal"
              className="inline-flex min-h-11 items-center px-3 text-[15px] font-medium text-prop-text underline-offset-4 hover:underline"
            >
              Go to Home
            </Link>
          </div>
        }
      />
    </div>
  )
}
