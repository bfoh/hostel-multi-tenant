import * as Sentry from '@sentry/nextjs'

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
    release:     process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,

    tracesSampleRate:        0.1,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 1.0,


    ignoreErrors: [
      'ResizeObserver loop limit exceeded',
      'ResizeObserver loop completed with undelivered notifications',
      'Non-Error promise rejection captured',
      'NetworkError when attempting to fetch resource',
    ],
  })

  // Session replay (rrweb) is most of Sentry's weight in the browser and
  // only records after an error (replaysOnErrorSampleRate), so it loads
  // once the page is idle instead of on every first paint — Sentry's own
  // lazy-loading pattern. An error before then is reported without a replay.
  const loadReplay = () => {
    import('@sentry/nextjs').then(({ replayIntegration }) => {
      Sentry.addIntegration(replayIntegration({ maskAllText: true, blockAllMedia: true }))
    }).catch(() => {})
  }
  if (typeof window !== 'undefined') {
    if ('requestIdleCallback' in window) window.requestIdleCallback(loadReplay, { timeout: 10_000 })
    else setTimeout(loadReplay, 5_000)
  }
}

// Lets Sentry time client-side navigations between pages (the SDK asks for
// this export; without it only full page loads are traced). A no-op when
// Sentry isn't configured.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
