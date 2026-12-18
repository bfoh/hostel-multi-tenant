'use client'

import Link from 'next/link'
import { CalendarDays, Check, ChevronDown } from 'lucide-react'
import type { ArchiveMode, ArchivePeriod } from '@/lib/reports/period-archive'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { periodLabel } from './report-ui'

const MODE_TABS: Array<{ value: ArchiveMode; label: string }> = [
  { value: 'week', label: 'Weeks' },
  { value: 'month', label: 'Months' },
  { value: 'year', label: 'Years' },
]

/**
 * One period control: a button showing the chosen period ("This week",
 * "Nov 2026"). Its menu switches between weeks, months and years and lists
 * every period in that mode's lookback (see lib/reports/period-archive.ts).
 * Navigation is plain query-param links, so pages stay Server Components.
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
  const currentText = current ? periodLabel(current, mode) : '—'

  function hrefFor(nextMode: ArchiveMode, idx: number) {
    const params = new URLSearchParams(extraParams)
    params.set('archiveMode', nextMode)
    params.set('archiveIdx', String(idx))
    return `${basePath}?${params.toString()}`
  }

  return (
    <div className="flex">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<CalendarDays />}
            trailingIcon={<ChevronDown />}
            aria-label={`Period: ${currentText}. Change period`}
          >
            {currentText}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-60 p-1">
          <div
            role="group"
            aria-label="Period length"
            className="bg-surface-sunken grid grid-cols-3 gap-1 rounded-md p-1"
          >
            {MODE_TABS.map((t) => (
              <DropdownMenuItem key={t.value} asChild>
                <Link
                  href={hrefFor(t.value, 0)}
                  aria-current={mode === t.value ? 'true' : undefined}
                  className={cn(
                    'flex min-h-9 justify-center rounded-[6px] px-2 text-[13px] font-medium',
                    mode === t.value
                      ? 'bg-surface text-text-primary shadow-xs'
                      : 'text-text-secondary'
                  )}
                >
                  {t.label}
                </Link>
              </DropdownMenuItem>
            ))}
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>{MODE_TABS.find((t) => t.value === mode)?.label}</DropdownMenuLabel>
          <div className="max-h-64 overflow-y-auto">
            {periods.map((p) => (
              <DropdownMenuItem key={p.idx} asChild>
                <Link
                  href={hrefFor(mode, p.idx)}
                  aria-current={p.idx === selectedIdx ? 'true' : undefined}
                  className={cn(
                    'flex items-center justify-between gap-2',
                    p.idx === selectedIdx && 'text-text-primary font-medium'
                  )}
                >
                  {periodLabel(p, mode)}
                  {p.idx === selectedIdx && (
                    <Check className="text-brand-text size-4" aria-hidden="true" />
                  )}
                </Link>
              </DropdownMenuItem>
            ))}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
