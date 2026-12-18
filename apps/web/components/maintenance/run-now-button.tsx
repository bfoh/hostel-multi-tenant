'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'

/** Creates this schedule's work order now, without waiting for the due date. */
export function RunNowButton({ scheduleId }: { scheduleId: string }) {
  const router  = useRouter()
  const [busy, setBusy] = useState(false)

  async function run() {
    setBusy(true)
    try {
      const res  = await fetch(`/api/pm-schedules/${scheduleId}/run`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      toast.success('Work order created')
      router.refresh()
    } catch (e: any) {
      toast.error('Couldn’t create the work order', e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button variant="secondary" leadingIcon={<Play />} loading={busy} onClick={run}>
      Run now
    </Button>
  )
}
