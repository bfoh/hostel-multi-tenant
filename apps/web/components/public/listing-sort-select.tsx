'use client'

import { useRouter } from 'next/navigation'
import { ArrowDownUp } from 'lucide-react'
import { browseHref, type BrowseParams } from '@/lib/browse-paths'

/**
 * Sort order for a list of results. The search comes in as a prop, not from
 * the address: on a landing page (/hostels/accra) the kind of stay and the
 * town are in the path, not the query string. Sorting by name goes back to
 * the landing page itself; any other order is a search of the visitor's own.
 */
export function ListingSortSelect({ current, search }: { current: string; search: BrowseParams }) {
  const router = useRouter()

  function onChange(value: string) {
    router.push(browseHref({ ...search, sort: value, page: undefined }))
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
