'use client'

import * as React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

/**
 * SegmentedControl — 2–5 mutually exclusive options that filter or switch
 * a view in place (Day / Week / Month, List / Board, This month / Last
 * month). Use Tabs for sections, SegmentedControl for modes.
 *
 *   <SegmentedControl value={view} onValueChange={setView} options={[
 *     { value: 'list', label: 'List' }, { value: 'board', label: 'Board' },
 *   ]} aria-label="View" />
 *
 *   <LinkSegmentedControl items={[{ href: '?p=month', label: 'Month', active: true }, …]} aria-label="Period" />
 */
export interface SegmentOption {
  value: string
  label: React.ReactNode
  icon?: React.ReactNode
  count?: number
  disabled?: boolean
}

const wrap = 'inline-flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-surface-sunken p-0.5 no-scrollbar'
const seg = cn(
  'inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium text-text-secondary transition-colors duration-fast md:h-8',
  'hover:text-text-primary disabled:opacity-50 [&_svg]:size-4',
)
// Selected: white fill with a teal edge and deep-teal text (not just a faint fill)
const segOn = 'bg-surface text-brand shadow-xs ring-[1.5px] ring-inset ring-brand-text hover:text-brand'

export function SegmentedControl({
  options,
  value,
  onValueChange,
  size = 'md',
  className,
  'aria-label': ariaLabel,
}: {
  options: SegmentOption[]
  value: string
  onValueChange: (v: string) => void
  size?: 'sm' | 'md'
  className?: string
  'aria-label': string
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])
  function onKeyDown(e: React.KeyboardEvent, i: number) {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    let n = i
    for (let k = 0; k < options.length; k++) {
      n = (n + dir + options.length) % options.length
      if (!options[n].disabled) break
    }
    onValueChange(options[n].value)
    refs.current[n]?.focus()
  }
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn(wrap, className)}>
      {options.map((o, i) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            disabled={o.disabled}
            onClick={() => onValueChange(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(seg, size === 'sm' && 'h-11 px-2.5 text-[13px] md:h-7', on && segOn)}
          >
            {o.icon}
            {o.label}
            {o.count !== undefined && <span className="num text-xs text-text-tertiary">{o.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function LinkSegmentedControl({
  items,
  className,
  'aria-label': ariaLabel,
}: {
  items: { href: string; label: React.ReactNode; active?: boolean; count?: number }[]
  className?: string
  'aria-label': string
}) {
  return (
    <nav aria-label={ariaLabel} className={cn(wrap, className)}>
      {items.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.active ? 'page' : undefined} className={cn(seg, t.active && segOn)}>
          {t.label}
          {t.count !== undefined && <span className="num text-xs text-text-tertiary">{t.count}</span>}
        </Link>
      ))}
    </nav>
  )
}
