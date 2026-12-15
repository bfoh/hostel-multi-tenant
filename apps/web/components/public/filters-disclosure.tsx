'use client'

import { useState, type ReactNode } from 'react'
import { ChevronDown, SlidersHorizontal } from 'lucide-react'

/**
 * /browse filters: a "Filters" pill on phones, where an always-open panel
 * pushed the results below the fold; always open beside the results on
 * large screens. `toolbar` (the sort) sits beside the pill on phones only.
 * Without JavaScript the button does nothing and the panel stays collapsed
 * on phones — the search form above still works.
 */
export function FiltersDisclosure({ activeCount, toolbar, children }: { activeCount: number; toolbar?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <div className="flex items-center gap-3 lg:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="browse-filters"
          onClick={() => setOpen((o) => !o)}
          className="bd-focus flex min-h-[44px] flex-1 items-center justify-between gap-3 rounded-full bg-bd-lilac pl-5 pr-4 text-[15px] font-semibold text-bd-violet transition-colors hover:bg-bd-violet-100"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Filters
            {activeCount > 0 && (
              <span className="grid h-6 min-w-[1.5rem] place-items-center rounded-full bg-bd-violet px-1.5 text-[12px] font-bold tabular-nums text-white">
                {activeCount}<span className="sr-only"> active</span>
              </span>
            )}
          </span>
          <ChevronDown className={`h-4 w-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        {toolbar}
      </div>
      <div id="browse-filters" className={`${open ? 'mt-3 block' : 'hidden'} lg:mt-0 lg:block`}>
        {children}
      </div>
    </div>
  )
}
