'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { KeyRound, X } from 'lucide-react'

const STORAGE_KEY = 'occ_pw_banner_dismissed'

/**
 * Shown to occupants who have not yet dismissed the "change your password" reminder.
 * Dismissed state persists in localStorage so it doesn't reappear after dismissal.
 */
export function ChangePasswordBanner({ createdAt }: { createdAt: string }) {
  const [visible, setVisible] = useState(false)
  const pathname = usePathname() ?? ''
  // Conversation screens fill the viewport; keep the reminder off them.
  const fullHeight = /^\/occupant-portal\/(messages|maintenance)\/(?!new$)[^/]+$/.test(pathname)

  useEffect(() => {
    // Only show if account is ≤ 30 days old AND not already dismissed
    const ageMs  = Date.now() - new Date(createdAt).getTime()
    const fresh  = ageMs < 30 * 24 * 60 * 60 * 1000
    const dismissed = localStorage.getItem(STORAGE_KEY) === 'true'
    if (fresh && !dismissed) setVisible(true)
  }, [createdAt])

  function dismiss() {
    localStorage.setItem(STORAGE_KEY, 'true')
    setVisible(false)
  }

  if (!visible || fullHeight) return null

  return (
    <div role="status" className="mb-4 flex items-start gap-3 rounded-lg border border-warning-border bg-warning-subtle py-3 pl-4 pr-1 text-sm">
      <KeyRound className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-text-primary">Set your own password</p>
        <p className="mt-0.5 text-text-secondary">
          You’re still using the temporary password we sent to your phone.
        </p>
        <Link
          href="/occupant-portal/settings/update-password"
          onClick={dismiss}
          className="mt-1 inline-flex min-h-[44px] items-center text-sm font-semibold text-prop-text underline-offset-4 hover:underline"
        >
          Change password
        </Link>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="flex size-11 shrink-0 items-center justify-center rounded-md text-text-tertiary transition-colors hover:bg-surface-sunken hover:text-text-primary"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  )
}
