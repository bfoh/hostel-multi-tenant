'use client'

import Link from 'next/link'
import { CalendarDays, ChevronDown } from 'lucide-react'
import type { ArchiveMode, ArchivePeriod } from '@/lib/reports/period-archive'
import { LinkSegmentedControl } from '@/components/ui/segmented-control'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

const MODE_TABS: Array<{ value: ArchiveMode; label: string }> = [
  { value: 'week',  label: 'Weekly' },
  { value: 'month', label: 'Monthly' },
  { value: 'year',  label: 'Yearly' },
]

/**
 * Weekly/Monthly/Yearly tabs + a dropdown of every period in that mode's
 * fixed lookback (see lib/reports/period-archive.ts) — ported from AMP
 * Lodge's "Booking Breakdown Archive" picker so any past week/month/year's
 * numbers are one click away instead of only "this" vs. "last."
 * Server-rendered pages compute `periods` and pass them in; navigation is
 * plain query-param links so the page itself stays a Server Component.
 */
export function PeriodArchivePicker({
  basePath,
  extraParams = {},
  mode,
  periods,
  selectedIdx,
}: {
  basePath: string
  extraParams?: Record<string, string>
  mode: ArchiveMode
  periods: ArchivePeriod[]
  selectedIdx: number
}) {
  const current = periods[selectedIdx] ?? periods[0]

  function hrefFor(nextMode: ArchiveMode, idx: number) {
    const params = new URLSearchParams(extraParams)
    params.set('archiveMode', nextMode)
    params.set('archiveIdx', String(idx))
    return `${basePath}?${params.toString()}`
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <LinkSegmentedControl
        aria-label="Period length"
        items={MODE_TABS.map((t) => ({ href: hrefFor(t.value, 0), label: t.label, active: mode === t.value }))}
      />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="sm" leadingIcon={<CalendarDays />} trailingIcon={<ChevronDown />} aria-label={`Period: ${current?.label ?? 'none'}`}>
            {current?.label ?? '—'}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-72 w-52 overflow-y-auto">
          {periods.map((p) => (
            <DropdownMenuItem key={p.idx} asChild>
              <Link
                href={hrefFor(mode, p.idx)}
                aria-current={p.idx === selectedIdx ? 'true' : undefined}
                className={cn(p.idx === selectedIdx && 'bg-brand-subtle font-medium text-brand')}
              >
                {p.label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
