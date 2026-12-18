import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * A short "how it works" guide, folded by default so the controls come
 * first. Native <details>, so it works without JavaScript.
 */
export function SettingsGuide({
  title,
  children,
  defaultOpen = false,
  className,
}: {
  title: React.ReactNode
  children: React.ReactNode
  defaultOpen?: boolean
  className?: string
}) {
  return (
    <details open={defaultOpen} className={cn('group rounded-lg border border-border bg-surface', className)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-4 py-2.5 text-sm font-medium text-text-primary hover:bg-surface-raised sm:px-5 [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-4 shrink-0 text-text-tertiary transition-transform duration-fast group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-border-muted px-4 py-4 text-sm leading-6 text-text-secondary sm:px-5">{children}</div>
    </details>
  )
}

/** Numbered steps inside a guide. */
export function GuideSteps({ steps }: { steps: React.ReactNode[] }) {
  return (
    <ol className="flex flex-col gap-3">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3">
          <span className="num flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-xs font-semibold text-text-secondary">
            {i + 1}
          </span>
          <div className="min-w-0 pt-0.5">{s}</div>
        </li>
      ))}
    </ol>
  )
}
