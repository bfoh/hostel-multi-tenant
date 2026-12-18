'use client'

import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'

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
  function handle() {
    const lines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  return (
    <Button type="button" variant="secondary" size="sm" onClick={handle} leadingIcon={<Download />}>
      {label}
    </Button>
  )
}
