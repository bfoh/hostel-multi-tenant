'use client'

import { useEffect } from 'react'

export function ServiceWorkerRegister() {
  useEffect(() => {
    // Not inside another site's frame (the booking widget): the offline
    // worker is for our own app, not for a page embedded elsewhere.
    if (window.self !== window.top) return
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .catch(() => {/* silent — SW is progressive enhancement */})
    }
  }, [])

  return null
}
