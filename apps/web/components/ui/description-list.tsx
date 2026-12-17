import * as React from 'react'
import { cn } from '@/lib/utils'

/**
 * DescriptionList — label/value pairs on detail pages.
 *
 *   <DescriptionList items={[
 *     { label: 'Phone', value: '024 123 4567' },
 *     { label: 'Balance', value: <Money value={56000} /> , align: 'right' },
 *   ]} />
 *
 * layout="rows": label left, value right (side panels, phone).
 * layout="grid": label above value in 2–3 columns (wide detail pages).
 */
export interface DescriptionItem {
  label: React.ReactNode
  value: React.ReactNode
  /** Span the full width in grid layout */
  full?: boolean
}

export function DescriptionList({
  items,
  layout = 'rows',
  columns = 2,
  className,
}: {
  items: DescriptionItem[]
  layout?: 'rows' | 'grid'
  columns?: 2 | 3
  className?: string
}) {
  if (layout === 'grid') {
    return (
      <dl className={cn('grid grid-cols-1 gap-x-6 gap-y-4', columns === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2', className)}>
        {items.map((it, i) => (
          <div key={i} className={cn('min-w-0', it.full && 'sm:col-span-full')}>
            <dt className="text-[13px] text-text-tertiary">{it.label}</dt>
            <dd className="mt-0.5 break-words text-sm text-text-primary">{it.value ?? '—'}</dd>
          </div>
        ))}
      </dl>
    )
  }
  return (
    <dl className={cn('divide-y divide-border-muted', className)}>
      {items.map((it, i) => (
        <div key={i} className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
          <dt className="shrink-0 text-sm text-text-tertiary">{it.label}</dt>
          <dd className="min-w-0 break-words text-right text-sm text-text-primary">{it.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
