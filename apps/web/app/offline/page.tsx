import type { Metadata } from 'next'
import { WifiOff } from 'lucide-react'
import { InlineStatusShell } from '@/components/auth/status-inline'

export const metadata: Metadata = { title: 'Offline' }

// public/sw.js serves this page from cache when a navigation fails, so it
// may load without any JS chunks or the site stylesheet: the status-page
// template in its inline-CSS form (components/auth/status-inline.tsx), and
// Retry is a plain link that reloads the URL the visitor was trying to reach.
export default function OfflinePage() {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 50, overflow: 'auto' }}>
      <InlineStatusShell
        appWhenSignedIn
        icon={<WifiOff width={28} height={28} strokeWidth={1.8} />}
        title="You’re offline"
        body="Check your internet connection, then try again. Nothing you saved is lost."
        actions={
          <a href="" className="sp-btn">
            Try again
          </a>
        }
      />
    </div>
  )
}
