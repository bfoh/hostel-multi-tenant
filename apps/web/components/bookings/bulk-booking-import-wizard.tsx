'use client'

import { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, FileSpreadsheet, Download, CheckCircle2, XCircle, Check } from 'lucide-react'
import * as XLSX from 'xlsx'

import {
  bookingImportRowSchema,
  coerceBookingRow,
  BOOKING_BULK_HEADERS,
  BOOKING_REQUIRED_HEADERS,
} from '@/lib/validation/booking-import'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { StatStrip, Stat } from '@/components/ui/stat'
import { TableCard, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { FormFooter } from '@/components/ui/form-layout'
import { formatDateRange } from '@/lib/format'
import { cn } from '@/lib/utils'

const MAX_ROWS = 500

type ParsedRow = {
  index: number
  raw: Record<string, unknown>
  data: Record<string, unknown>
  errors: string[]
  selected: boolean
}

type ImportResult = {
  created: number
  errors: { row: number; message: string }[]
}

type Step = 'upload' | 'preview' | 'done'

function readFileAsRows(file: File): Promise<Record<string, unknown>[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.onload = () => {
      try {
        const data = new Uint8Array(reader.result as ArrayBuffer)
        const wb = XLSX.read(data, { type: 'array', cellDates: true })
        const sheet = wb.Sheets[wb.SheetNames[0]]
        if (!sheet) {
          resolve([])
          return
        }
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
          defval: '',
          raw: false,
        })
        resolve(rows)
      } catch (e) {
        reject(e instanceof Error ? e : new Error('Failed to parse file'))
      }
    }
    reader.readAsArrayBuffer(file)
  })
}

function validateHeaders(rawRows: Record<string, unknown>[]): string | null {
  if (rawRows.length === 0) return 'File is empty.'
  const headers = Object.keys(rawRows[0]).map((h) => h.toLowerCase().trim())
  const missing = BOOKING_REQUIRED_HEADERS.filter((h) => !headers.includes(h))
  if (missing.length) {
    return `Missing required column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}.`
  }
  // Soft check: at least one of occupant_phone or occupant_student_id present
  if (!headers.includes('occupant_phone') && !headers.includes('occupant_student_id')) {
    return 'Need at least one of: occupant_phone or occupant_student_id.'
  }
  return null
}

function processRows(raw: Record<string, unknown>[]): ParsedRow[] {
  return raw.map((r, i) => {
    const coerced = coerceBookingRow(r)
    const parsed = bookingImportRowSchema.safeParse(coerced)
    const errors: string[] = []
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const path = issue.path.join('.')
        errors.push(path ? `${path}: ${issue.message}` : issue.message)
      }
    }
    return {
      index: i + 1,
      raw: r,
      data: coerced,
      errors,
      selected: errors.length === 0,
    }
  })
}

export function BulkBookingImportWizard() {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [step, setStep] = useState<Step>('upload')
  const [fileName, setFileName] = useState<string>('')
  const [parseError, setParseError] = useState<string | null>(null)
  const [parsing, setParsing] = useState(false)
  const [rows, setRows] = useState<ParsedRow[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [dragging, setDragging] = useState(false)

  const stats = useMemo(() => {
    const valid = rows.filter((r) => r.errors.length === 0).length
    const invalid = rows.length - valid
    const selected = rows.filter((r) => r.selected).length
    return { total: rows.length, valid, invalid, selected }
  }, [rows])

  async function handleFile(file: File) {
    setParsing(true)
    setParseError(null)
    setFileName(file.name)
    try {
      const raw = await readFileAsRows(file)
      const headerErr = validateHeaders(raw)
      if (headerErr) {
        setParseError(headerErr)
        setParsing(false)
        return
      }
      if (raw.length > MAX_ROWS) {
        setParseError(`File contains ${raw.length} rows. Max is ${MAX_ROWS} per import. Split into smaller files.`)
        setParsing(false)
        return
      }
      setRows(processRows(raw))
      setStep('preview')
    } catch (e) {
      setParseError(e instanceof Error ? e.message : 'Failed to parse file')
    } finally {
      setParsing(false)
    }
  }

  function downloadTemplate() {
    const headers = [...BOOKING_BULK_HEADERS]
    const example: Record<string, string> = {
      occupant_phone: '0551109602',
      occupant_student_id: '',
      room_number: 'A101',
      check_in_date: '2026-01-15',
      check_out_date: '2026-05-30',
      source: 'walk_in',
      semester: 'first',
      academic_year: '2025/2026',
      discount_amount: '0',
      discount_reason: '',
      notes: '',
    }

    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet([example], { header: headers })
    XLSX.utils.book_append_sheet(wb, ws, 'Bookings')

    const enums = [
      { field: 'source', allowed: 'walk_in | phone | website | widget | voice_ai | referral' },
      { field: 'check_in_date / check_out_date', allowed: 'YYYY-MM-DD (or DD/MM/YYYY)' },
      { field: 'discount_amount', allowed: 'integer, minor currency unit' },
      { field: 'occupant lookup', allowed: 'Either occupant_phone OR occupant_student_id (must exist)' },
      { field: 'room lookup', allowed: 'room_number (must exist in this hostel)' },
    ]
    const wsEnum = XLSX.utils.json_to_sheet(enums)
    XLSX.utils.book_append_sheet(wb, wsEnum, 'Reference')

    XLSX.writeFile(wb, 'bookings-template.xlsx')
  }

  function downloadErrorReport() {
    if (!result) return
    const data = result.errors.map((e) => ({ row: e.row, error: e.message }))
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet(data, { header: ['row', 'error'] })
    XLSX.utils.book_append_sheet(wb, ws, 'Errors')
    XLSX.writeFile(wb, 'bookings-import-errors.xlsx')
  }

  function toggleRow(idx: number) {
    setRows((prev) => prev.map((r) => (r.index === idx ? { ...r, selected: !r.selected } : r)))
  }

  function selectAllValid() {
    setRows((prev) => prev.map((r) => ({ ...r, selected: r.errors.length === 0 })))
  }

  function deselectAll() {
    setRows((prev) => prev.map((r) => ({ ...r, selected: false })))
  }

  async function submitImport() {
    const payload = rows.filter((r) => r.selected && r.errors.length === 0).map((r) => r.data)
    if (payload.length === 0) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/bookings/bulk-import', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ rows: payload }),
      })
      const json = await res.json()
      if (!res.ok) {
        setParseError(json.error ?? 'Import failed')
        setSubmitting(false)
        return
      }
      setResult({ created: json.created ?? 0, errors: json.errors ?? [] })
      setStep('done')
    } catch (e) {
      setParseError(e instanceof Error ? e.message : 'Import failed')
    } finally {
      setSubmitting(false)
    }
  }

  function reset() {
    setStep('upload')
    setFileName('')
    setParseError(null)
    setRows([])
    setResult(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const stepIndex = step === 'upload' ? 1 : step === 'preview' ? 2 : 3

  // ── Step: upload ────────────────────────────────────────────────
  if (step === 'upload') {
    return (
      <div className="flex flex-col gap-5">
        <ImportSteps current={stepIndex} />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <div className="flex flex-col gap-5">
            <section aria-labelledby="bi-template" className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="flex items-start gap-3">
                <StepNumber n={1} />
                <div>
                  <h2 id="bi-template" className="text-[15px] font-semibold text-text-primary">Download the template</h2>
                  <p className="mt-0.5 text-[13px] text-text-tertiary">An Excel file with every column and one example row. Fill one booking per row.</p>
                </div>
              </div>
              <Button variant="secondary" leadingIcon={<Download />} onClick={downloadTemplate} className="shrink-0">
                Download template
              </Button>
            </section>

            <section aria-labelledby="bi-upload" className="rounded-lg border border-border bg-surface p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <StepNumber n={2} />
                <div>
                  <h2 id="bi-upload" className="text-[15px] font-semibold text-text-primary">Upload your file</h2>
                  <p className="mt-0.5 text-[13px] text-text-tertiary">Excel (.xlsx, .xls) or CSV, up to {MAX_ROWS} rows. Nothing is saved until you review it.</p>
                </div>
              </div>
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragging(true)
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragging(false)
                  const f = e.dataTransfer.files?.[0]
                  if (f) handleFile(f)
                }}
                className={cn(
                  'mt-4 flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed px-4 py-10 text-center transition-colors duration-fast',
                  dragging ? 'border-brand bg-brand-subtle' : 'border-border-strong bg-surface-raised',
                )}
              >
                <FileSpreadsheet className="size-9 text-text-tertiary" aria-hidden="true" />
                <div>
                  <p className="text-sm font-medium text-text-primary">Drop your file here, or choose one</p>
                  {fileName ? (
                    <p className="mt-1 text-[13px] text-text-secondary">{fileName}</p>
                  ) : (
                    <p className="mt-1 text-[13px] text-text-tertiary">.xlsx, .xls or .csv</p>
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) handleFile(f)
                  }}
                />
                <Button leadingIcon={<Upload />} loading={parsing} onClick={() => fileRef.current?.click()}>
                  Choose file
                </Button>
              </div>
              {parseError && (
                <Alert tone="danger" title="We couldn’t read that file" className="mt-4" role="alert">
                  {parseError}
                </Alert>
              )}
            </section>
          </div>

          <aside className="rounded-lg border border-border bg-surface">
            <div className="border-b border-border-muted px-4 py-3.5">
              <h2 className="text-[15px] font-semibold text-text-primary">What the file needs</h2>
              <p className="mt-0.5 text-[13px] text-text-tertiary">Occupants and rooms must already exist. Imported bookings start as awaiting payment.</p>
            </div>
            <dl className="divide-y divide-border-muted text-[13px]">
              {[
                ['Required', 'room_number, check_in_date, check_out_date, source'],
                ['Occupant', 'occupant_phone or occupant_student_id'],
                ['Source', 'walk_in, phone, website, widget, voice_ai or referral'],
                ['Dates', 'YYYY-MM-DD (DD/MM/YYYY also works)'],
              ].map(([k, v]) => (
                <div key={k} className="flex flex-col gap-1 px-4 py-3">
                  <dt className="font-medium text-text-primary">{k}</dt>
                  <dd className="font-mono text-[13px] leading-5 text-text-secondary">{v}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>
      </div>
    )
  }

  // ── Step: done ──────────────────────────────────────────────────
  if (step === 'done' && result) {
    const hasErrors = result.errors.length > 0
    return (
      <div className="flex flex-col gap-5">
        <ImportSteps current={stepIndex} />
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<CheckCircle2 className="text-success" />}
            title={`${result.created} booking${result.created !== 1 ? 's' : ''} created`}
            description={
              hasErrors
                ? `${result.errors.length} row${result.errors.length !== 1 ? 's' : ''} failed. Download the error report, fix those rows and import them again.`
                : 'Every selected row was imported.'
            }
            action={<Button onClick={() => router.push('/bookings')}>View bookings</Button>}
            secondaryAction={
              <Button variant="secondary" onClick={reset}>
                Import another file
              </Button>
            }
          />
        </div>

        {hasErrors && (
          <TableCard
            toolbar={
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-text-primary">
                  Failed rows <span className="num text-text-tertiary">{result.errors.length}</span>
                </p>
                <Button variant="secondary" size="sm" leadingIcon={<Download />} onClick={downloadErrorReport}>
                  Download report
                </Button>
              </div>
            }
          >
            <div className="max-h-72 overflow-auto">
              <Table density="compact">
                <THead>
                  <tr>
                    <TH className="w-20">Row</TH>
                    <TH>Error</TH>
                  </tr>
                </THead>
                <TBody>
                  {result.errors.map((e, i) => (
                    <TR key={`${e.row}-${i}`}>
                      <TD className="num text-text-secondary">{e.row}</TD>
                      <TD className="text-text-secondary">{e.message}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
          </TableCard>
        )}
      </div>
    )
  }

  // ── Step: preview ───────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-5">
      <ImportSteps current={stepIndex} />

      <StatStrip columns={4}>
        <Stat label="Rows in file" value={stats.total} hint={fileName} />
        <Stat label="Ready to import" value={stats.valid} />
        <Stat label="With errors" value={stats.invalid} tone={stats.invalid > 0 ? 'danger' : undefined} />
        <Stat label="Selected" value={stats.selected} />
      </StatStrip>

      {parseError && (
        <Alert tone="danger" title="Import failed" role="alert">
          {parseError}
        </Alert>
      )}

      <TableCard
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-text-secondary">Rows with errors can’t be imported. Fix them in the file and upload again.</p>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={selectAllValid}>
                Select all valid
              </Button>
              <Button variant="ghost" size="sm" onClick={deselectAll}>
                Deselect all
              </Button>
            </div>
          </div>
        }
      >
        <div className="max-h-[60vh] overflow-auto">
          <Table density="compact">
            <THead>
              <tr>
                <TH className="w-10">
                  <span className="sr-only">Select</span>
                </TH>
                <TH className="w-12">Row</TH>
                <TH>Occupant</TH>
                <TH>Room</TH>
                <TH>Stay</TH>
                <TH>Source</TH>
                <TH>Check</TH>
              </tr>
            </THead>
            <TBody>
              {rows.map((r) => {
                const ok = r.errors.length === 0
                const occupant = String(r.data.occupant_phone ?? '') || String(r.data.occupant_student_id ?? '') || '—'
                const ci = String(r.data.check_in_date ?? '')
                const co = String(r.data.check_out_date ?? '')
                const isIso = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s)
                return (
                  <TR key={r.index} selected={r.selected} className={cn(!ok && 'bg-danger-subtle/40 hover:bg-danger-subtle/60')}>
                    <TD>
                      <Checkbox
                        aria-label={`Include row ${r.index}`}
                        checked={r.selected}
                        disabled={!ok}
                        onCheckedChange={() => toggleRow(r.index)}
                      />
                    </TD>
                    <TD className="num text-text-tertiary">{r.index}</TD>
                    <TD className="num text-text-secondary">{occupant}</TD>
                    <TD className="font-medium">{String(r.data.room_number ?? '')}</TD>
                    <TD className="num whitespace-nowrap text-text-secondary">
                      {isIso(ci) && isIso(co) ? formatDateRange(ci, co) : `${ci} – ${co}`}
                    </TD>
                    <TD className="capitalize text-text-secondary">{String(r.data.source ?? '').replace('_', ' ')}</TD>
                    <TD>
                      {ok ? (
                        <Badge variant="success" dot>Ready</Badge>
                      ) : (
                        <span className="inline-flex max-w-[320px] items-start gap-1.5 text-[13px] text-danger" title={r.errors.join('\n')}>
                          <XCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{r.errors[0]}</span>
                        </span>
                      )}
                    </TD>
                  </TR>
                )
              })}
            </TBody>
          </Table>
        </div>
      </TableCard>

      <FormFooter start={fileName ? <span className="truncate">{fileName}</span> : undefined}>
        <Button variant="secondary" onClick={reset} disabled={submitting}>
          Start over
        </Button>
        <Button leadingIcon={<Upload />} loading={submitting} disabled={stats.selected === 0} onClick={submitImport}>
          Import {stats.selected} booking{stats.selected !== 1 ? 's' : ''}
        </Button>
      </FormFooter>
    </div>
  )
}

/* ── Shared import layout pieces ───────────────────────────────────────── */

function StepNumber({ n }: { n: number }) {
  return (
    <span aria-hidden="true" className="num flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-[13px] font-semibold text-brand-text">
      {n}
    </span>
  )
}

const IMPORT_STEPS = ['Get the template', 'Upload', 'Review and import']

function ImportSteps({ current }: { current: number }) {
  // current: 1 = upload screen (template + upload), 2 = review, 3 = done
  return (
    <ol aria-label="Import steps" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]">
      {IMPORT_STEPS.map((label, i) => {
        const n = i + 1
        const done = current === 3 || (current === 2 && n <= 2)
        const active = (current === 1 && n <= 2) || (current === 2 && n === 3)
        return (
          <li key={label} className="flex items-center gap-2" aria-current={active && !done ? 'step' : undefined}>
            <span
              className={cn(
                'num flex size-6 items-center justify-center rounded-full text-xs font-semibold',
                done ? 'bg-brand text-brand-fg' : active ? 'bg-brand-subtle text-brand-text ring-1 ring-brand/30' : 'bg-surface-sunken text-text-tertiary',
              )}
            >
              {done ? <Check className="size-3.5" aria-hidden="true" /> : n}
            </span>
            <span className={cn(done || active ? 'font-medium text-text-primary' : 'text-text-tertiary')}>{label}</span>
            {n < IMPORT_STEPS.length && <span aria-hidden="true" className="h-px w-6 bg-border-strong sm:w-10" />}
          </li>
        )
      })}
    </ol>
  )
}
