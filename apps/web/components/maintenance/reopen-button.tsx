'use client'

import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'

export function ReopenButton({ requestId, onReopened }: { requestId: string; onReopened: () => void }) {
  const [busy, setBusy] = useState(false)
  const click = async () => {
    setBusy(true)
    const res = await fetch(`/api/maintenance/${requestId}/reopen`, { method: 'POST' })
    setBusy(false)
    if (res.ok) {
      toast.success('Work order reopened')
      onReopened()
    } else {
      toast.error('Couldn’t reopen the work order')
    }
  }
  return (
    <Button variant="secondary" size="sm" leadingIcon={<RotateCcw />} loading={busy} onClick={click}>
      Reopen
    </Button>
  )
}
