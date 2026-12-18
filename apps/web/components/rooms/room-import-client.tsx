'use client'

import { useState, useRef } from 'react'
import Link from 'next/link'
import { CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react'

import { StatusBadge, Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableCard, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { EmptyState } from '@/components/ui/empty-state'

interface Category { id: string; name: string }

interface ValidRow {
  room_number: string; category_id: string; floor: number | null; block: string | null; status: string; notes: string | null
}

interface ImportError { row: number; message: string }

const TEMPLATE_CSV = `room_number,category_name,floor,block,status,notes
101,Single Room,1,A,available,
102,Single Room,1,A,available,
201,Double Room,2,B,available,Near study hall
202,Double Room,2,B,maintenance,Being repainted`

const STATUSES = ['available', 'occupied', 'reserved', 'maintenance', 'inactive']

export function RoomImportClient({ categories }: { categories: Category[] }) {
  const [file, setFile]         = useState<File | null>(null)
  const [preview, setPreview]   = useState<ValidRow[] | null>(null)
  const [errors, setErrors]     = useState<ImportError[]>([])
  const [importing, setImporting] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [result, setResult]     = useState<{ imported: number } | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const catMap = new Map(categories.map((c) => [c.id, c.name]))

  function downloadTemplate() {
    const blob = new Blob([TEMPLATE_CSV], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'rooms_template.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  async function runPreview() {
    if (!file) return
    setPreviewing(true); setErrors([]); setPreview(null); setServerError(null)
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('dry_run', 'true')
      const res = await fetch('/api/rooms/import', { method: 'POST', body: form })
      const data = await res.json()
      if (res.status === 422) { setErrors(data.errors ?? []); return }
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setPreview(data.rows ?? [])
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setPreviewing(false)
    }
  }

  async function runImport() {
    if (!file) return
    setImporting(true); setServerError(null)
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch('/api/rooms/import', { method: 'POST', body: form })
      const data = await res.json()
      if (res.status === 422) { setErrors(data.errors ?? []); setPreview(null); return }
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setResult({ imported: data.imported })
      setPreview(null)
      setFile(null)
      if (fileRef.current) fileRef.current.value = ''
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setImporting(false)
    }
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null
    setFile(f); setPreview(null); setErrors([]); setResult(null); setServerError(null)
  }

  const COLUMNS = [
    { name: 'room_number', need: 'Required', example: '101' },
    { name: 'category_name', need: 'Required', example: categories[0]?.name ?? 'Single Room' },
    { name: 'floor', need: 'Optional', example: '1' },
    { name: 'block', need: 'Optional', example: 'A' },
    { name: 'status', need: 'Optional', example: 'available' },
    { name: 'notes', need: 'Optional', example: 'Near study hall' },
  ]

  if (result) {
    return (
      <Card>
        <EmptyState
          icon={<CheckCircle2 className="text-success" />}
          title={`${result.imported} ${result.imported === 1 ? 'room' : 'rooms'} imported`}
          description="Rooms with the same number as an existing room were updated."
          action={<Button asChild><Link href="/rooms">View rooms</Link></Button>}
          secondaryAction={<Button variant="secondary" onClick={() => { setResult(null); setErrors([]) }}>Import another file</Button>}
        />
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader actions={<Button variant="secondary" size="sm" leadingIcon={<Download />} onClick={downloadTemplate}>Template</Button>}>
          <CardTitle>1. Prepare your file</CardTitle>
          <CardDescription>One room per row. Download the template, fill it in and save it as CSV (up to 500 rows).</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="overflow-hidden rounded-md border border-border">
            <Table density="compact" stickyHeader={false} caption="CSV columns">
              <THead>
                <TR><TH>Column</TH><TH>Needed</TH><TH className="hidden sm:table-cell">Example</TH></TR>
              </THead>
              <TBody>
                {COLUMNS.map((c) => (
                  <TR key={c.name}>
                    <TD><span className="ref-number text-[13px]">{c.name}</span></TD>
                    <TD muted>{c.need}</TD>
                    <TD muted className="hidden sm:table-cell">{c.example}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
          <div className="flex flex-col gap-2 text-[13px] text-text-secondary">
            <p>
              <span className="font-medium text-text-primary">Status</span> can be {STATUSES.map((st, i) => (
                <span key={st}>{i > 0 && (i === STATUSES.length - 1 ? ' or ' : ', ')}<span className="ref-number">{st}</span></span>
              ))}. Leave it empty for available.
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-text-primary">Room types you can use:</span>
              {categories.length === 0
                ? <span>none yet. <Link href="/rooms/categories/new" className="text-brand-text underline underline-offset-4">Create a room type</Link> first.</span>
                : categories.map((c) => <Badge key={c.id}>{c.name}</Badge>)}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Upload and check</CardTitle>
          <CardDescription>We check every row before anything is saved.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={onFileChange} className="peer sr-only" id="rooms-csv" />
          {file ? (
            <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-raised px-4 py-3">
              <FileSpreadsheet className="size-5 shrink-0 text-text-tertiary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-text-primary">{file.name}</p>
                <p className="num text-[13px] text-text-tertiary">{(file.size / 1024).toFixed(1)} KB</p>
              </div>
              <Button variant="ghost" size="sm" leadingIcon={<X />} onClick={() => { setFile(null); setPreview(null); setErrors([]); if (fileRef.current) fileRef.current.value = '' }}>
                Remove
              </Button>
            </div>
          ) : (
            <label
              htmlFor="rooms-csv"
              className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-border-strong px-6 py-10 text-center transition-colors hover:border-brand-text hover:bg-surface-raised peer-focus-visible:ring-2 peer-focus-visible:ring-brand-text/40"
            >
              <Upload className="size-6 text-text-tertiary" aria-hidden="true" />
              <span className="text-sm font-medium text-text-primary">Choose a CSV file</span>
              <span className="text-[13px] text-text-tertiary">.csv, up to 500 rows</span>
            </label>
          )}

          {file && !preview && (
            <div>
              <Button onClick={runPreview} loading={previewing}>Check file</Button>
            </div>
          )}

          {serverError && <Alert tone="danger" title="Couldn’t read the file">{serverError}</Alert>}

          {errors.length > 0 && (
            <Alert tone="danger" title={`${errors.length} ${errors.length === 1 ? 'row needs' : 'rows need'} fixing`}>
              <p>Correct these rows and upload the file again. Nothing has been saved.</p>
              <ul className="mt-2 flex flex-col gap-1">
                {errors.slice(0, 20).map((e, i) => (
                  <li key={i}><span className="font-medium text-text-primary">Row {e.row}:</span> {e.message}</li>
                ))}
                {errors.length > 20 && <li>…and {errors.length - 20} more</li>}
              </ul>
            </Alert>
          )}
        </CardContent>
      </Card>

      {preview && preview.length > 0 && (
        <section aria-labelledby="preview-title" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="preview-title" className="text-base font-semibold text-text-primary">3. Review and import</h2>
              <p className="mt-0.5 text-[13px] text-text-tertiary">{preview.length} {preview.length === 1 ? 'room is' : 'rooms are'} ready. Rooms that already exist are updated.</p>
            </div>
            <Button leadingIcon={<Upload />} loading={importing} onClick={runImport}>
              Import {preview.length} {preview.length === 1 ? 'room' : 'rooms'}
            </Button>
          </div>
          <TableCard footer={preview.length > 20 ? <p className="text-[13px] text-text-tertiary">Showing 20 of {preview.length} rows</p> : undefined}>
            <Table density="compact" caption="Rooms to import">
              <THead>
                <TR><TH>Room</TH><TH>Room type</TH><TH>Block</TH><TH>Floor</TH><TH>Status</TH></TR>
              </THead>
              <TBody>
                {preview.slice(0, 20).map((r, i) => (
                  <TR key={i}>
                    <TD className="font-medium">{r.room_number}</TD>
                    <TD muted>{catMap.get(r.category_id) ?? r.category_id}</TD>
                    <TD muted>{r.block ?? '—'}</TD>
                    <TD muted>{r.floor ?? '—'}</TD>
                    <TD><StatusBadge status={r.status} /></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableCard>
        </section>
      )}
    </div>
  )
}
