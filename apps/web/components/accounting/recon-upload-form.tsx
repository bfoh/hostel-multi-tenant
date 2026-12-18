'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'
import { cn } from '@/lib/utils'

export function ReconUploadForm() {
  const router   = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)

  const [dragging,   setDragging]   = useState(false)
  const [file,       setFile]       = useState<File | null>(null)
  const [uploading,  setUploading]  = useState(false)
  const [error,      setError]      = useState('')

  function onFiles(files: FileList | null) {
    const f = files?.[0]
    if (!f) return
    if (!f.name.endsWith('.csv') && f.type !== 'text/csv') {
      setError('Choose a CSV file. Most banks offer a CSV download next to the PDF statement.')
      return
    }
    setFile(f)
    setError('')
  }

  async function handleUpload() {
    if (!file) return
    setError('')
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)

      const res  = await fetch('/api/reconcile/upload', { method: 'POST', body: fd })
      const data = await res.json()

      if (!res.ok) throw new Error(data.error ?? 'Upload failed')

      router.push(`/accounting/reconcile/${data.uploadId}`)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); onFiles(e.dataTransfer.files) }}
        className={cn(
          'flex flex-col gap-3 rounded-lg border border-dashed px-4 py-4 transition-colors sm:flex-row sm:items-center',
          dragging ? 'border-brand bg-brand-subtle/50' : 'border-border-strong bg-surface-raised/50',
        )}
      >
        <input
          ref={inputRef}
          id="recon-file"
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(e) => onFiles(e.target.files)}
        />
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-text-tertiary ring-1 ring-border" aria-hidden="true">
          {file ? <FileText className="size-5" /> : <Upload className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          {file ? (
            <>
              <p className="truncate text-sm font-medium text-text-primary">{file.name}</p>
              <p className="text-[13px] text-text-tertiary">{(file.size / 1024).toFixed(1)} KB · ready to upload</p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-text-primary">Drop a statement CSV here, or choose a file</p>
              <p className="text-[13px] text-text-tertiary">Works with GCB, Absa, Ecobank and MTN MoMo exports.</p>
            </>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Button variant="secondary" onClick={() => inputRef.current?.click()}>
            {file ? 'Change file' : 'Choose file'}
          </Button>
          <Button leadingIcon={<Upload />} onClick={handleUpload} disabled={!file} loading={uploading}>
            Upload and match
          </Button>
        </div>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      <details className="group rounded-lg border border-border-muted px-4 py-3 text-sm">
        <summary className="cursor-pointer select-none font-medium text-text-primary marker:text-text-tertiary">
          Which columns are read?
        </summary>
        <p className="mt-2 text-[13px] text-text-secondary">Column names are recognised automatically. Any of these work:</p>
        <dl className="mt-2 grid gap-x-4 gap-y-1.5 text-[13px] sm:grid-cols-[110px_minmax(0,1fr)]">
          <dt className="text-text-tertiary">Date</dt><dd className="font-mono text-xs text-text-secondary">date, txn_date, transaction_date, value_date</dd>
          <dt className="text-text-tertiary">Description</dt><dd className="font-mono text-xs text-text-secondary">description, narration, details, particulars</dd>
          <dt className="text-text-tertiary">Money out</dt><dd className="font-mono text-xs text-text-secondary">debit, dr, withdrawal, debit_amount</dd>
          <dt className="text-text-tertiary">Money in</dt><dd className="font-mono text-xs text-text-secondary">credit, cr, deposit, credit_amount, amount</dd>
          <dt className="text-text-tertiary">Reference</dt><dd className="font-mono text-xs text-text-secondary">reference, ref, transaction_id, receipt_no</dd>
        </dl>
      </details>
    </div>
  )
}
