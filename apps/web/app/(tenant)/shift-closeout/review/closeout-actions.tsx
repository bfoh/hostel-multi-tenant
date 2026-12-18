'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { saveJson } from '@/lib/client/save-json'

export function CloseoutActions({ closeoutId }: { closeoutId: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function approve() {
    setBusy(true)
    try {
      if (await saveJson('/api/shift-closeout/review', { id: closeoutId, status: 'approved' }, { what: 'the approval' })) {
        router.refresh()
      }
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
