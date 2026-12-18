'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function ExportCsvButton({ from, to }: { from: string; to: string }) {
  const [busy, setBusy] = useState(false)

  async function download() {
    setBusy(true)
    try {
      const url = `/api/reports/daily/export?from=${from}&to=${to}`
      // Use anchor click to honor content-disposition
      const a = document.createElement('a')
      a.href = url
      a.download = `daily-report_${from}_${to}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button variant="secondary" size="sm" className="max-md:h-11" onClick={download} loading={busy} leadingIcon={<Download />}>
      Export CSV
    </Button>
  )
}
