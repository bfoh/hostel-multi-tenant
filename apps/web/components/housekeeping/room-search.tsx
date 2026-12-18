'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { SearchInput } from '@/components/ui/filter-bar'

/**
 * Room search that applies as you type (no Search button). It sets the same
 * `?q=` the old GET form sent, keeps the status tab, and goes back to page 1.
 */
export function RoomSearch({ initial }: { initial: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [value, setValue] = useState(initial)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) { first.current = false; return }
    const t = setTimeout(() => {
      const next = new URLSearchParams(params.toString())
      const q = value.trim()
      if (q) next.set('q', q)
      else next.delete('q')
      next.delete('page')
      const qs = next.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  return (
    <SearchInput
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onClear={() => setValue('')}
      placeholder="Search room or block"
      aria-label="Search rooms by number or block"
      enterKeyHint="search"
    />
  )
}
