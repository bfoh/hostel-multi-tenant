'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check } from 'lucide-react'

import { Button } from '@/components/ui/button'

export function CloseoutActions({ closeoutId }: { closeoutId: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function approve() {
    setBusy(true)
    try {
      await fetch('/api/shift-closeout/review', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: closeoutId, status: 'approved' }),
      })
      router.refresh()
    } catch {
      // silently handle
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button size="sm" variant="secondary" className="max-md:h-11" leadingIcon={<Check />} loading={busy} onClick={approve}>
      Approve
    </Button>
  )
}
