'use client'

import { useSyncExternalStore } from 'react'

/**
 * The unread-message total the phone tab bar already fetches, shared so the
 * More page's Messages row can show the same number without a second request.
 */
let total = 0
const listeners = new Set<() => void>()

export function setUnreadTotal(n: number) {
  if (n === total) return
  total = n
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

export function useUnreadTotal() {
  return useSyncExternalStore(subscribe, () => total, () => 0)
}

/** Count pill for a list row ("6"); renders nothing at zero. */
export function UnreadRowCount() {
  const n = useUnreadTotal()
  if (!n) return null
  return (
    <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-danger px-2 text-xs font-semibold text-white">
      {n > 99 ? '99+' : n}
      <span className="sr-only"> unread</span>
    </span>
  )
}
