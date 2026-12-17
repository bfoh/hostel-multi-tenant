'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * Error boundary for every owner/staff page. Stays inside the app shell
 * (sidebar and header keep working), teal brand, no violet.
 */
export default function TenantError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center sm:py-24" role="alert">
      <div className="flex size-12 items-center justify-center rounded-full bg-danger-subtle text-danger" aria-hidden="true">
        <AlertTriangle className="size-6" />
      </div>
      <h1 className="mt-5 font-display text-xl font-semibold text-text-primary">This page didn&apos;t load</h1>
      <p className="mt-2 text-sm text-text-secondary">
        Something went wrong on our side. Your data is safe. Try again, and if it keeps happening, send us the reference below.
      </p>
      {error.digest && (
        <p className="mt-3 text-xs text-text-tertiary">
          Reference: <span className="ref-number">{error.digest}</span>
        </p>
      )}
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <Button onClick={reset} leadingIcon={<RefreshCw />}>
          Try again
        </Button>
        <Button variant="secondary" asChild>
          <Link href="/dashboard">Go to dashboard</Link>
        </Button>
      </div>
    </div>
  )
}
