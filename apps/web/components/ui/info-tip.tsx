'use client'

import * as React from 'react'
import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

/**
 * InfoTip: a small (i) after a label that opens a short definition on tap,
 * click or keyboard (a popover, not a hover tooltip, so it works on phones).
 * Use it for every metric whose meaning or date range isn't obvious.
 *
 *   <Stat label="Money received" info="Payments that reached you, 1–31 Dec 2026. Refunds are taken off." … />
 *   <MetricLabel label="Earnings per room (RevPAR)" info="Room income ÷ rooms available, this month." />
 *
 * The icon is 14 px but the tap area is 44 px.
 */
export function InfoTip({
  children,
  label = 'What this means',
  className,
  side = 'top',
}: {
  /** The definition. Keep it to one or two short sentences. */
  children: React.ReactNode
  /** Accessible name of the button, e.g. "About Money received" */
  label?: string
  className?: string
  side?: 'top' | 'bottom' | 'left' | 'right'
}) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={label}
        className={cn(
          // 16 px to the eye, 44 px to the finger: 14 px padding on each side, cancelled by
          // negative margins so the line and the layout don't move
          'relative -m-3.5 box-content inline-flex size-4 shrink-0 items-center justify-center rounded-full p-3.5 align-[-2px] text-text-tertiary transition-colors duration-fast hover:text-text-primary',
          className,
        )}
      >
        <Info className="size-3.5" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent side={side} className="w-auto max-w-[17rem] p-3 text-[13px] font-normal leading-[18px] text-text-secondary">
        {children}
      </PopoverContent>
    </Popover>
  )
}

/** A label followed by an InfoTip, for stat labels, table headers and chart titles. */
export function MetricLabel({ label, info, className }: { label: React.ReactNode; info?: React.ReactNode; className?: string }) {
  if (!info) return <>{label}</>
  return (
    // Plain inline text, not flex: when a long label wraps, the (i) stays right
    // after the last word (the no-break space glues it) instead of floating
    // to the middle right of a two-line box.
    <span className={className}>
      {label}
      {'\u00A0'}
      <InfoTip label={typeof label === 'string' ? `About ${label}` : 'What this means'}>{info}</InfoTip>
    </span>
  )
}
