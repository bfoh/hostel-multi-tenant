'use client'

import * as Sentry from '@sentry/nextjs'
import { useEffect } from 'react'
import { BeddiloWordmark } from '@/components/brand/beddilo-logo'

/* Replaces the root layout when it fails, so there is no site stylesheet
   or font here: inline styles only. Same look as the homepage: the slanted
   violet-to-peach band below the logo, Plum text on white, a violet pill
   button. */
const css = `
  .ge-band { position: absolute; inset: 64px 0 auto 0; height: 190px; z-index: 0; background: linear-gradient(115deg, #4F2FC6 0%, #6240E3 38%, #8968EF 62%, #FDC58A 100%); clip-path: polygon(0 0, 100% 0, 100% 72%, 0 100%); }
  .ge-logo { position: absolute; top: 18px; left: 20px; z-index: 1; color: #221430; }
  .ge-logo svg { display: block; width: 112px; height: auto; }
  .ge-card { position: relative; z-index: 1; width: 100%; max-width: 420px; box-sizing: border-box; background: #FFFFFF; border-radius: 24px; padding: 32px 24px; text-align: center; box-shadow: 0 24px 48px -20px rgba(34,20,48,0.35), 0 0 0 1px rgba(34,20,48,0.06); }
  .ge-card h1 { margin: 0 0 8px; color: #221430; font-size: 28px; line-height: 1.1; letter-spacing: -0.03em; font-weight: 700; }
  .ge-card p { margin: 0 0 24px; color: #5B5266; font-size: 16px; line-height: 1.5; }
  .ge-btn { min-height: 48px; padding: 0 28px; border: 0; border-radius: 999px; background: #6240E3; color: #FFFFFF; font: inherit; font-size: 15px; font-weight: 600; cursor: pointer; transition: background-color 150ms; }
  .ge-btn:hover { background: #4F2FC6; }
  .ge-btn:focus-visible { outline: 2px solid #6240E3; outline-offset: 3px; }
  @media (min-width: 640px) { .ge-band { height: 280px; } .ge-logo { top: 16px; left: 32px; } .ge-logo svg { width: 128px; } .ge-card { padding: 40px 32px; } }
  @media (prefers-reduced-motion: reduce) { .ge-btn { transition: none; } }
`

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
      <body
        style={{
          position: 'relative',
          margin: 0,
          padding: '96px 20px 64px',
          minHeight: '100vh',
          boxSizing: 'border-box',
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
          background: '#FFFFFF',
          color: '#221430',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <style>{css}</style>
        <div className="ge-band" aria-hidden="true" />
        <div className="ge-logo"><BeddiloWordmark /></div>
        <main className="ge-card">
          <h1>Something went wrong</h1>
          <p>We&apos;ve been notified and are looking into it. Try again in a moment.</p>
          <button type="button" className="ge-btn" onClick={() => reset()}>
            Try again
          </button>
        </main>
      </body>
    </html>
  )
}
