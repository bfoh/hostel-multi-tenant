'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowDownUp } from 'lucide-react'

export function ListingSortSelect({ current }: { current: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()

  function onChange(value: string) {
    const params = new URLSearchParams(searchParams.toString())
    params.set('sort', value)
    params.delete('page')
    router.push(`/browse?${params.toString()}`)
  }

  return (
    <label className="relative flex shrink-0 items-center gap-2 text-[14px] font-semibold text-bd-slate">
      <span className="sr-only sm:not-sr-only">Sort by</span>
      <ArrowDownUp className="pointer-events-none absolute left-3.5 h-4 w-4 text-bd-violet sm:hidden" aria-hidden="true" />
      <select
        value={current}
        onChange={(e) => onChange(e.target.value)}
        className="bd-focus min-h-[44px] cursor-pointer rounded-full border-0 bg-white pl-9 pr-9 sm:pl-4 text-[16px] font-semibold text-bd-ink ring-1 ring-inset ring-bd-ink/15 transition-colors hover:bg-bd-lilac sm:text-[15px]"
      >
        <option value="name">Name</option>
        <option value="price_asc">Lowest price</option>
        <option value="price_desc">Highest price</option>
      </select>
    </label>
  )
}
