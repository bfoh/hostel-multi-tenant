'use client'

import { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Upload,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import * as XLSX from 'xlsx'

import {
  occupantSchema,
  coerceOccupantRow,
  OCCUPANT_BULK_HEADERS,
  OCCUPANT_REQUIRED_HEADERS,
} from '@/lib/validation/occupant'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { Checkbox } from '@/components/ui/checkbox'
import { EmptyState } from '@/components/ui/empty-state'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Table, TableCard, THead, TBody, TR, TH, TD } from '@/components/ui/table'

const MAX_ROWS = 1000

type ParsedRow = {
  index: number          // 1-based, position in source file (data rows only)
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
  const missing = OCCUPANT_REQUIRED_HEADERS.filter((h) => !headers.includes(h))
  if (missing.length) {
    return `Missing required column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Download the template for the correct format.`
  }
  return null
}

function processRows(raw: Record<string, unknown>[]): ParsedRow[] {
  return raw.map((r, i) => {
    const coerced = coerceOccupantRow(r)
    const parsed = occupantSchema.safeParse(coerced)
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

export function BulkImportWizard() {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [step, setStep] = useState<Step>('upload')
  const [fileName, setFileName] = useState<string>('')
  const [parseError, setParseError] = useState<string | null>(null)
  const [parsing, setParsing] = useState(false)
  const [rows, setRows] = useState<ParsedRow[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)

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
      const processed = processRows(raw)
      setRows(processed)
      setStep('preview')
    } catch (e) {
      setParseError(e instanceof Error ? e.message : 'Failed to parse file')
    } finally {
      setParsing(false)
    }
  }

  function downloadTemplate() {
    const headers = [...OCCUPANT_BULK_HEADERS]
    const example: Record<string, string> = {
      first_name: 'Ama',
      last_name: 'Asante',
      other_names: '',
      phone: '0551109602',
      alternate_phone: '',
      email: 'ama@example.com',
      gender: 'female',
      date_of_birth: '2002-05-14',
      type: 'student',
      national_id_type: 'ghana_card',
      national_id_number: 'GHA-000000000-0',
      institution: 'UPSA',
      student_id: '10350163',
      programme: 'BSc Accounting',
      year_of_study: '2',
      semester: 'first',
      home_address: 'Accra',
      region_of_origin: 'Greater Accra',
      notes: '',
    }

    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet([example], { header: headers })
    XLSX.utils.book_append_sheet(wb, ws, 'Occupants')

    const enums = [
      { field: 'type', allowed: 'student | professional | guest | staff' },
      { field: 'gender', allowed: 'male | female | prefer_not_to_say' },
      { field: 'national_id_type', allowed: 'ghana_card | passport | voters_id | nhis' },
      { field: 'semester', allowed: 'first | second | summer' },
      { field: 'year_of_study', allowed: '1-10 (integer)' },
      { field: 'date_of_birth', allowed: 'YYYY-MM-DD' },
    ]
    const wsEnum = XLSX.utils.json_to_sheet(enums)
    XLSX.utils.book_append_sheet(wb, wsEnum, 'Reference')

    XLSX.writeFile(wb, 'occupants-template.xlsx')
  }

  function downloadErrorReport() {
    if (!result) return
    const data = result.errors.map((e) => ({
      row: e.row,
      error: e.message,
    }))
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet(data, { header: ['row', 'error'] })
    XLSX.utils.book_append_sheet(wb, ws, 'Errors')
    XLSX.writeFile(wb, 'occupants-import-errors.xlsx')
  }

  function toggleRow(idx: number) {
    setRows((prev) =>
      prev.map((r) => (r.index === idx ? { ...r, selected: !r.selected } : r)),
    )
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
      const res = await fetch('/api/occupants/bulk', {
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

  // ── Step: upload ────────────────────────────────────────────────
  if (step === 'upload') {
    return (
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader actions={<Button variant="secondary" size="sm" leadingIcon={<Download />} onClick={downloadTemplate}>Template</Button>}>
            <CardTitle>1. Prepare your file</CardTitle>
            <CardDescription>Use the Excel template: one person per row, up to {MAX_ROWS} rows.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm text-text-secondary">
            <p>
              <span className="font-medium text-text-primary">Required:</span> first name, last name, phone and type
              (<span className="ref-number">first_name</span>, <span className="ref-number">last_name</span>, <span className="ref-number">phone</span>, <span className="ref-number">type</span>).
            </p>
            <div className="overflow-hidden rounded-md border border-border">
              <Table density="compact" stickyHeader={false} caption="Allowed values">
                <THead><TR><TH>Column</TH><TH>Allowed values</TH></TR></THead>
                <TBody>
                  <TR><TD><span className="ref-number text-[13px]">type</span></TD><TD muted>student, professional, guest, staff</TD></TR>
                  <TR><TD><span className="ref-number text-[13px]">gender</span></TD><TD muted>male, female, prefer_not_to_say</TD></TR>
                  <TR><TD><span className="ref-number text-[13px]">national_id_type</span></TD><TD muted>ghana_card, passport, voters_id, nhis</TD></TR>
                  <TR><TD><span className="ref-number text-[13px]">semester</span></TD><TD muted>first, second, summer</TD></TR>
                  <TR><TD><span className="ref-number text-[13px]">date_of_birth</span></TD><TD muted>YYYY-MM-DD, e.g. 2003-05-14</TD></TR>
                </TBody>
              </Table>
            </div>
            <p>Everyone imported starts as <span className="font-medium text-text-primary">pending</span> until they’re booked into a room.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Upload</CardTitle>
            <CardDescription>Excel (.xlsx, .xls) or CSV. We check every row before anything is saved.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <input
              ref={fileRef}
              id="occupants-file"
              type="file"
              accept=".xlsx,.xls,.csv"
              className="peer sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handleFile(f)
              }}
            />
            <label
              htmlFor="occupants-file"
              className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-border-strong px-6 py-10 text-center transition-colors hover:border-brand-text hover:bg-surface-raised peer-focus-visible:ring-2 peer-focus-visible:ring-brand-text/40"
            >
              <FileSpreadsheet className="size-6 text-text-tertiary" aria-hidden="true" />
              <span className="text-sm font-medium text-text-primary">{parsing ? 'Reading file…' : 'Choose a spreadsheet'}</span>
              <span className="text-[13px] text-text-tertiary">{fileName || `.xlsx, .xls or .csv, up to ${MAX_ROWS} rows`}</span>
            </label>
            {parseError && <Alert tone="danger" title="Couldn’t use this file">{parseError}</Alert>}
          </CardContent>
        </Card>
      </div>
    )
  }

  // ── Step: done ──────────────────────────────────────────────────
  if (step === 'done' && result) {
    const hasErrors = result.errors.length > 0
    return (
      <div className="flex flex-col gap-6">
        <Card>
          <EmptyState
            icon={<CheckCircle2 className="text-success" />}
            title={`${result.created} ${result.created === 1 ? 'occupant' : 'occupants'} imported`}
            description={hasErrors ? `${result.errors.length} ${result.errors.length === 1 ? 'row' : 'rows'} failed. Download the error report, fix them and import again.` : 'Everyone is on your occupants list now.'}
            action={<Button onClick={() => router.push('/occupants')}>View occupants</Button>}
            secondaryAction={<Button variant="secondary" onClick={reset}>Import another file</Button>}
          />
        </Card>

        {hasErrors && (
          <TableCard
            toolbar={
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-text-primary">Rows that failed ({result.errors.length})</p>
                <Button variant="secondary" size="sm" leadingIcon={<Download />} onClick={downloadErrorReport}>Error report</Button>
              </div>
            }
          >
            <Table density="compact" caption="Import errors">
              <THead><TR><TH className="w-20">Row</TH><TH>Problem</TH></TR></THead>
              <TBody>
                {result.errors.map((e, i) => (
                  <TR key={`${e.row}-${i}`}>
                    <TD className="num">{e.row}</TD>
                    <TD muted>{e.message}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableCard>
        )}
      </div>
    )
  }

  // ── Step: preview ───────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-6">
      <StatStrip columns={4}>
        <Stat label="Rows" value={stats.total} hint={fileName} />
        <Stat label="Ready" value={stats.valid} tone={stats.valid ? 'success' : 'default'} />
        <Stat label="Need fixing" value={stats.invalid} tone={stats.invalid ? 'danger' : 'default'} />
        <Stat label="Selected" value={stats.selected} />
      </StatStrip>

      {parseError && <Alert tone="danger" title="Import failed">{parseError}</Alert>}
      {stats.invalid > 0 && (
        <Alert tone="warning" title={`${stats.invalid} ${stats.invalid === 1 ? 'row' : 'rows'} can’t be imported`}>
          They’re shown in red with the reason. Fix them in your file and import them later.
        </Alert>
      )}

      <TableCard
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-text-secondary">Untick anyone you don’t want to import.</p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={selectAllValid}>Select all ready</Button>
              <Button variant="ghost" size="sm" onClick={deselectAll}>Clear</Button>
            </div>
          </div>
        }
      >
        <div className="max-h-[60vh] overflow-auto">
          <Table density="compact" caption="Rows to import">
            <THead>
              <TR>
                <TH className="w-10"><span className="sr-only">Import</span></TH>
                <TH className="w-12">Row</TH>
                <TH>Name</TH>
                <TH>Phone</TH>
                <TH className="hidden md:table-cell">Type</TH>
                <TH className="hidden lg:table-cell">Institution</TH>
                <TH>Check</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((r) => {
                const ok = r.errors.length === 0
                const name = `${String(r.data.first_name ?? '')} ${String(r.data.last_name ?? '')}`.trim()
                return (
                  <TR key={r.index} selected={r.selected} className={ok ? undefined : 'bg-danger-subtle/40'}>
                    <TD>
                      <Checkbox
                        checked={r.selected}
                        disabled={!ok}
                        onCheckedChange={() => toggleRow(r.index)}
                        aria-label={`Import ${name || `row ${r.index}`}`}
                      />
                    </TD>
                    <TD muted className="num">{r.index}</TD>
                    <TD className="font-medium">{name || '—'}</TD>
                    <TD muted className="num whitespace-nowrap">{String(r.data.phone ?? '') || '—'}</TD>
                    <TD muted className="hidden capitalize md:table-cell">{String(r.data.type ?? '') || '—'}</TD>
                    <TD muted className="hidden lg:table-cell">{String(r.data.institution ?? '') || '—'}</TD>
                    <TD>
                      {ok ? (
                        <span className="inline-flex items-center gap-1 text-[13px] font-medium text-success">
                          <CheckCircle2 className="size-4" aria-hidden="true" /> Ready
                        </span>
                      ) : (
                        <span className="inline-flex items-start gap-1 text-[13px] font-medium text-danger" title={r.errors.join('\n')}>
                          <XCircle className="mt-px size-4 shrink-0" aria-hidden="true" /> {r.errors[0]}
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

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={reset} disabled={submitting}>Start again</Button>
        <Button leadingIcon={<Upload />} loading={submitting} disabled={stats.selected === 0} onClick={submitImport}>
          Import {stats.selected} {stats.selected === 1 ? 'occupant' : 'occupants'}
        </Button>
      </div>
    </div>
  )
}
