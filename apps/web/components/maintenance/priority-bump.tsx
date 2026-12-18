'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PriorityIndicator } from '@/components/ui/badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const
type P = typeof PRIORITIES[number]

export function PriorityBump({
  requestId, current, onChange,
}: {
  requestId: string
  current:   P
  onChange:  (next: P) => void
}) {
  const [busy, setBusy] = useState(false)

  const set = async (next: P) => {
    if (next === current) return
    setBusy(true)
    const res = await fetch(`/api/maintenance/${requestId}/priority`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ priority: next }),
    })
    setBusy(false)
    if (res.ok) onChange(next)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="xs" loading={busy} trailingIcon={<ChevronDown />} aria-label={`Priority: ${current}. Change`}>
          <PriorityIndicator level={current} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={current} onValueChange={(v) => set(v as P)}>
          {PRIORITIES.map(p => (
            <DropdownMenuRadioItem key={p} value={p}><PriorityIndicator level={p} /></DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
