'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { saveFile } from '@/lib/native/save-file'
import { toast } from '@/components/ui/toaster'

export function ExportCsvButton({ from, to }: { from: string; to: string }) {
  const [busy, setBusy] = useState(false)

  async function download() {
    setBusy(true)
    try {
      const res = await fetch(`/api/reports/daily/export?from=${from}&to=${to}`)
      if (!res.ok) throw new Error('The report couldn’t be exported. Try again.')
      await saveFile(`daily-report_${from}_${to}.csv`, await res.blob())
    } catch (e) {
      toast.error('Export failed', e instanceof Error ? e.message : 'Try again in a moment.')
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
