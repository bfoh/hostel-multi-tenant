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
    <label className="relative flex shrink-0 items-center">
      <span className="sr-only">Sort by</span>
      <ArrowDownUp className="pointer-events-none absolute left-3.5 h-4 w-4 text-bd-slate" aria-hidden="true" />
      <select
        value={current}
        onChange={(e) => onChange(e.target.value)}
        className="bd-select bd-focus min-h-[44px] w-auto cursor-pointer rounded-full py-2 pl-10 text-[15px] font-semibold ring-bd-ink/15 max-sm:text-[16px]"
      >
        <option value="name">Sort: name</option>
        <option value="price_asc">Lowest price first</option>
        <option value="price_desc">Highest price first</option>
      </select>
    </label>
  )
}
