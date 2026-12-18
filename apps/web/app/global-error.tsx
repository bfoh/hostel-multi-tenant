'use client'

import * as Sentry from '@sentry/nextjs'
import { useEffect } from 'react'
import { AlertTriangle } from 'lucide-react'
import { InlineStatusShell } from '@/components/auth/status-inline'

/* Replaces the root layout when it fails, so there is no site stylesheet
   or font here: the status-page template in its inline-CSS form
   (components/auth/status-inline.tsx). */

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <html lang="en">
      <head>
        <title>Something went wrong · Beddilo</title>
      </head>
      <body style={{ margin: 0 }}>
        <InlineStatusShell
          danger
          icon={<AlertTriangle width={28} height={28} strokeWidth={1.8} />}
          title="Something went wrong"
          body="We’ve been told about it and are looking into it. Try again in a moment."
          actions={
            <>
              <button type="button" className="sp-btn" onClick={() => reset()}>
                Try again
              </button>
              {/* Plain <a>: the router may be what failed */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/" className="sp-link">Go to the home page</a>
            </>
          }
          note={
            error.digest ? (
              <>
                If it keeps happening, tell support this reference: <code>{error.digest}</code>
              </>
            ) : undefined
          }
        />
      </body>
    </html>
  )
}
