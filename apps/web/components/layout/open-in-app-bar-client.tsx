'use client'

import { useEffect, useState } from 'react'
import { Smartphone, X } from 'lucide-react'

import { appLinkFor, opensInApp } from '@/lib/native/app-link-paths'

const DISMISS_KEY = 'beddilo:open-in-app-dismissed'
const DISMISS_DAYS = 14

export function OpenInAppBarClient({ rootDomain }: { rootDomain: string }) {
  const [href, setHref] = useState<string | null>(null)

  useEffect(() => {
    const until = Number(localStorage.getItem(DISMISS_KEY) ?? 0)
    if (until > Date.now()) return
    const { host, pathname, search } = window.location
    if (!opensInApp(pathname)) return
    setHref(appLinkFor(host, pathname + search, rootDomain))
  }, [rootDomain])

  if (!href) return null

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_DAYS * 86_400_000))
    setHref(null)
  }

  return (
    <div className="hide-in-app flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2 text-[13px] text-text-primary sm:px-6 lg:hidden">
      <div className="flex min-w-0 items-center gap-2.5">
        <Smartphone className="size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
        <p className="min-w-0">You have the Beddilo app.</p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {/* A plain link to the other Beddilo host: the phone hands it to the app. */}
        <a
          href={href}
          className="inline-flex h-8 items-center rounded-md bg-brand px-3 text-[13px] font-medium text-brand-fg transition-colors hover:bg-brand-hover"
        >
          Open in app
        </a>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Hide for two weeks"
          className="inline-flex size-11 items-center justify-center rounded-md text-text-tertiary hover:bg-surface-raised hover:text-text-primary"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
