'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { saveFile } from '@/lib/native/save-file'
import { toast } from '@/components/ui/toaster'

interface Props {
  filename: string
  /** Column headers in order */
  headers: string[]
  /** Rows aligned to headers; values stringified as-is (escape any commas/quotes) */
  rows: (string | number)[][]
  label?: string
}

function escapeCell(v: string | number): string {
  const s = String(v)
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

export function ExportCsvButton({ filename, headers, rows, label = 'Export CSV' }: Props) {
  const [busy, setBusy] = useState(false)

  async function handle() {
    const lines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))]
    setBusy(true)
    try {
      await saveFile(filename, lines.join('\n'))
    } catch (e) {
      toast.error('Export failed', e instanceof Error ? e.message : 'Try again in a moment.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button type="button" variant="secondary" size="sm" onClick={handle} loading={busy} leadingIcon={<Download />}>
      {label}
    </Button>
  )
}
