'use client'

import { useState, type ReactNode } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'

/**
 * /browse filters: a "Filters" pill (with how many are on) in the results
 * toolbar that opens the filter form in a sheet: a bottom sheet on phones,
 * a panel from the right on wider screens. The results keep the full
 * width. The form inside is the page's own plain GET form, unchanged.
 */
export function FiltersDisclosure({ activeCount, children }: { activeCount: number; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className={`bd-focus inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full px-4 text-[15px] font-semibold transition-colors ${
          activeCount > 0
            ? 'bg-bd-violet-50 text-bd-violet-700 ring-1 ring-inset ring-bd-violet/40 hover:bg-bd-violet-100'
            : 'bg-white text-bd-ink ring-1 ring-inset ring-bd-ink/15 hover:bg-bd-lilac'
        }`}
      >
        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
        Filters
        {activeCount > 0 && (
          <span className="grid h-6 min-w-[1.5rem] place-items-center rounded-full bg-bd-violet px-1.5 text-[12px] font-bold tabular-nums text-white">
            {activeCount}<span className="sr-only"> on</span>
          </span>
        )}
      </SheetTrigger>
      <SheetContent
        side="responsive"
        title="Filters"
        bare
        className="bg-white text-bd-ink max-sm:rounded-t-[24px] [&_h2]:font-display [&_h2]:text-[18px] [&_h2]:font-bold [&_h2]:text-bd-ink"
      >
        {children}
      </SheetContent>
    </Sheet>
  )
}
