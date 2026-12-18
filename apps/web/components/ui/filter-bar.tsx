'use client'

import * as React from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Input, InputGroup } from './input'
import { Button } from './button'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { filterChipClass } from './filter-chip'

// Server pages: import filterChipClass from './filter-chip' (this file is a client module).
export { filterChipClass }

/**
 * Toolbar and FilterBar — the row above a list.
 *
 *   <FilterBar
 *     search={<SearchInput name="q" defaultValue={q} placeholder="Search guests" />}
 *     filters={<><FilterChip active>All</FilterChip><FilterChip>Unpaid</FilterChip></>}
 *     more={<…extra Fields…/>} moreCount={2}
 *     actions={<Button variant="secondary" size="sm">Export</Button>}
 *   />
 *
 * Works inside a GET <form> (SearchInput is a real input with a name), so
 * server-rendered list pages keep their URL filters. On phones the chips
 * scroll sideways and "More filters" opens the same popover.
 */
export function Toolbar({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('flex flex-wrap items-center gap-2', className)}>{children}</div>
}

export const SearchInput = React.forwardRef<HTMLInputElement, React.ComponentProps<typeof Input> & { onClear?: () => void }>(
  ({ className, onClear, ...props }, ref) => (
    <InputGroup
      className={className}
      prefix={<Search aria-hidden="true" />}
      suffix={
        onClear && props.value ? (
          <button type="button" onClick={onClear} aria-label="Clear search" className="flex size-7 items-center justify-center rounded text-text-tertiary hover:text-text-primary">
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : undefined
      }
    >
      <Input ref={ref} type="search" aria-label={props['aria-label'] ?? props.placeholder ?? 'Search'} {...props} />
    </InputGroup>
  ),
)
SearchInput.displayName = 'SearchInput'

export const FilterChip = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; count?: number }
>(({ className, active, count, children, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    aria-pressed={active}
    className={cn(filterChipClass(active), className)}
    {...props}
  >
    {children}
    {count !== undefined && <span className={cn('num text-xs', active ? 'text-brand-fg/80' : 'text-text-tertiary')}>{count}</span>}
  </button>
))
FilterChip.displayName = 'FilterChip'

export function FilterBar({
  search,
  filters,
  more,
  moreCount,
  actions,
  className,
}: {
  search?: React.ReactNode
  filters?: React.ReactNode
  more?: React.ReactNode
  moreCount?: number
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-4 flex flex-col gap-2 lg:flex-row lg:items-center', className)}>
      {search && <div className="w-full lg:max-w-xs">{search}</div>}
      {(filters || more) && (
        <div className="scroll-fade-x no-scrollbar -mx-4 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0 lg:[mask-image:none]">
          {filters}
          {more && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="secondary" size="sm" className="shrink-0 rounded-full" leadingIcon={<SlidersHorizontal />}>
                  More filters
                  {moreCount ? <span className="num inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-xs text-brand-fg">{moreCount}</span> : null}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-80">
                <div className="flex flex-col gap-4">{more}</div>
              </PopoverContent>
            </Popover>
          )}
        </div>
      )}
      {actions && <div className="flex shrink-0 items-center gap-2 lg:ml-auto">{actions}</div>}
    </div>
  )
}
