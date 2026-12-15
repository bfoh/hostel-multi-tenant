'use client'

import { useRouter, useSearchParams } from 'next/navigation'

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
    <label className="flex shrink-0 items-center gap-2 text-[14px] text-bd-slate">
      Sort by
      <select
        value={current}
        onChange={(e) => onChange(e.target.value)}
        className="bd-focus min-h-[40px] cursor-pointer rounded-lg border border-bd-ink/15 bg-white px-2.5 text-[16px] font-medium text-bd-ink sm:text-[14px]"
      >
        <option value="name">Name</option>
        <option value="price_asc">Lowest price</option>
        <option value="price_desc">Highest price</option>
      </select>
    </label>
  )
}
