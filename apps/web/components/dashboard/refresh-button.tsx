'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function RefreshButton({ date }: { date: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [err, setErr]   = useState<string | null>(null)

  async function refresh() {
    setBusy(true); setErr(null)
    try {
      const res = await fetch(`/api/reports/daily/${date}`, { method: 'POST' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setErr(typeof data.error === 'string' ? data.error : 'Refresh failed')
        return
      }
      router.refresh()
    } catch {
      setErr('Network error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      {err && <span role="alert" className="text-xs text-danger">{err}</span>}
      <Button variant="secondary" size="sm" className="max-md:h-11" onClick={refresh} loading={busy} leadingIcon={<RefreshCw />}>
        Refresh
      </Button>
    </div>
  )
}
