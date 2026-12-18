'use client'

import { useRef, useState } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { X } from 'lucide-react'
import { NativeSelect } from '@/components/ui/input'
import { Combobox } from '@/components/ui/combobox'
import { DateRangePicker } from '@/components/ui/date-picker'
import { Button } from '@/components/ui/button'

interface Props {
  accounts:      { id: string; code: string; name: string }[]
  sources:       { id: string; label: string }[]
  activeSource?: string
  activeFrom?:   string
  activeTo?:     string
  activeAccount?:string
}

/** Journal filters. Same URL params as before: source, account, from, to. */
export function JournalFilters({ accounts, sources, activeSource, activeFrom, activeTo, activeAccount }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()
  const [resetKey, setResetKey] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const push = (patch: Record<string, string | null | undefined>) => {
    const next = new URLSearchParams(search.toString())
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    const qs = next.toString()
    router.push(qs ? `${pathname}?${qs}` : pathname)
  }

  const reset = () => {
    setResetKey((k) => k + 1)
    router.push(pathname)
  }
  const hasFilters = Boolean(activeSource || activeFrom || activeTo || activeAccount)

  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <NativeSelect
        aria-label="Source"
        value={activeSource ?? ''}
        onChange={(e) => push({ source: e.target.value || null })}
        className="sm:w-44"
      >
        <option value="">All sources</option>
        {sources.map((s) => (
          <option key={s.id} value={s.id}>{s.label}</option>
        ))}
      </NativeSelect>

      <Combobox
        key={`acc-${resetKey}`}
        aria-label="Account"
        className="sm:w-64"
        value={activeAccount ?? ''}
        onValueChange={(v) => push({ account: v || null })}
        placeholder="All accounts"
        searchPlaceholder="Search accounts"
        options={[
          { value: '', label: 'All accounts' },
          ...accounts.map((a) => ({ value: a.id, label: `${a.code} · ${a.name}` })),
        ]}
      />

      <DateRangePicker
        key={`range-${resetKey}`}
        aria-label="Date range"
        className="sm:w-60"
        placeholder="Any date"
        defaultValue={{ from: activeFrom, to: activeTo }}
        onValueChange={(v) => {
          if (timer.current) clearTimeout(timer.current)
          timer.current = setTimeout(() => push({ from: v.from ?? null, to: v.to ?? null }), 350)
        }}
      />

      {hasFilters && (
        <Button variant="ghost" size="sm" onClick={reset} leadingIcon={<X />}>
          Clear filters
        </Button>
      )}
    </div>
  )
}
