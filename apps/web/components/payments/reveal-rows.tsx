'use client'

import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * Shows the first `step` rows already loaded, then "Show more" reveals the
 * next batch. Purely client-side: no extra queries, and the server page's
 * own pagination params are untouched. Desktop and phone layouts share one
 * count through context.
 */
const RevealContext = React.createContext<{ count: number; total: number; more: () => void; step: number }>({
  count: Infinity, total: 0, more: () => {}, step: 20,
})

export function RevealProvider({ total, step = 20, children }: { total: number; step?: number; children: React.ReactNode }) {
  const [count, setCount] = React.useState(step)
  const more = React.useCallback(() => setCount((c) => c + step), [step])
  return <RevealContext.Provider value={{ count, total, more, step }}>{children}</RevealContext.Provider>
}

export function RevealItems({ items }: { items: React.ReactNode[] }) {
  const { count } = React.useContext(RevealContext)
  return <>{items.slice(0, count)}</>
}

export function RevealMore({ noun = 'rows' }: { noun?: string }) {
  const { count, total, more, step } = React.useContext(RevealContext)
  if (count >= total) return null
  const next = Math.min(step, total - count)
  return (
    <div className="flex flex-col items-center gap-1 border-t border-border-muted px-4 py-3">
      <Button variant="secondary" size="sm" leadingIcon={<ChevronDown />} onClick={more}>
        Show {next} more
      </Button>
      <p className="text-[13px] text-text-tertiary" aria-live="polite">
        Showing {Math.min(count, total)} of {total} {noun}
      </p>
    </div>
  )
}
