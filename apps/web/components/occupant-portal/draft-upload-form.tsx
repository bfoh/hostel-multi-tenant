'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, FileText, X, Camera, Upload } from 'lucide-react'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useNativeCamera } from '@/lib/native/use-camera'
import { haptics } from '@/lib/native/haptics'

interface Props {
  bookingId:     string
  defaultAmount: number   // pesewas
  defaultBank:   string
  /** Kept for callers; the colour now comes from <PropertyTheme>. */
  color?:        string
}

function ghsString(pesewas: number) {
  return (pesewas / 100).toFixed(2)
}
function pesewasFromInput(input: string): number {
  // Accepts "3,600", "3600.50", "3,600.5"
  const cleaned = input.replace(/[^0-9.]/g, '')
  const cedis   = parseFloat(cleaned)
  if (Number.isNaN(cedis) || cedis <= 0) return 0
  return Math.round(cedis * 100)
}

export function DraftUploadForm({ bookingId, defaultAmount, defaultBank }: Props) {
  const router = useRouter()
  const [file,         setFile]         = useState<File | null>(null)
  const [amountInput,  setAmountInput]  = useState(ghsString(defaultAmount))
  const [draftNumber,  setDraftNumber]  = useState('')
  const [bankName,     setBankName]     = useState(defaultBank)
  const [depositDate,  setDepositDate]  = useState(() => new Date().toISOString().slice(0, 10))
  const [note,         setNote]         = useState('')
  const [submitting,   setSubmitting]   = useState(false)
  const [error,        setError]        = useState<string | null>(null)

  const amountPesewas = pesewasFromInput(amountInput)
  const ready = !!file && amountPesewas > 0 && draftNumber.length > 0 && bankName.length > 1 && /^\d{4}-\d{2}-\d{2}$/.test(depositDate)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!ready || !file) return
    setSubmitting(true); setError(null)

    const fd = new FormData()
    fd.append('booking_id',   bookingId)
    fd.append('amount',       String(amountPesewas))
    fd.append('draft_number', draftNumber)
    fd.append('bank_name',    bankName)
    fd.append('deposit_date', depositDate)
    if (note) fd.append('note', note)
    fd.append('file',         file)

    try {
      const res  = await fetch('/api/occupant/bank-draft', { method: 'POST', body: fd })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error ?? 'Submission failed')
      haptics.success()
      router.refresh()
    } catch (e: any) {
      setError(e.message)
      haptics.error()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 px-4 pb-4 pt-3" noValidate>
      <FilePicker file={file} setFile={setFile} setError={setError} />

      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount paid (GH₵)">
          <Input
            size="lg"
            inputMode="decimal"
            className="num"
            value={amountInput}
            onChange={e => setAmountInput(e.target.value)}
          />
        </Field>
        <Field label="Slip number">
          <Input
            size="lg"
            value={draftNumber}
            onChange={e => setDraftNumber(e.target.value)}
            maxLength={40}
          />
        </Field>
        <Field label="Bank">
          <Input
            size="lg"
            value={bankName}
            onChange={e => setBankName(e.target.value)}
            maxLength={120}
          />
        </Field>
        <Field label="Date paid">
          <Input
            size="lg"
            type="date"
            value={depositDate}
            onChange={e => setDepositDate(e.target.value)}
          />
        </Field>
      </div>

      <Field label="Note" optional>
        <Input
          size="lg"
          value={note}
          onChange={e => setNote(e.target.value)}
          maxLength={140}
          placeholder="For example, first semester room fees"
        />
      </Field>

      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}

      <button type="submit" disabled={!ready || submitting} aria-busy={submitting || undefined} className="prop-btn prop-ring w-full">
        {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
        {submitting ? 'Sending…' : 'Send for checking'}
      </button>
      {!ready && !submitting && (
        <p className="text-center text-xs text-text-tertiary">Add the slip, amount, slip number, bank and date to continue.</p>
      )}
    </form>
  )
}

function FilePicker({
  file, setFile, setError,
}: { file: File | null; setFile: (f: File | null) => void; setError: (s: string | null) => void }) {
  const { isNative, takePhoto } = useNativeCamera()

  async function snap() {
    const f = await takePhoto()
    if (!f) return
    if (f.size > 5 * 1024 * 1024) { setError('Photo is larger than 5 MB'); return }
    setError(null)
    setFile(f)
  }

  return (
    <div className="space-y-2">
      {isNative && !file && (
        <button type="button" onClick={snap} className="prop-btn prop-ring w-full">
          <Camera className="size-4" aria-hidden="true" />
          Take a photo of the slip
        </button>
      )}

      {file ? (
        <div className="flex min-h-14 items-center gap-3 rounded-lg border border-border bg-surface-raised px-3">
          <FileText className="size-5 shrink-0 text-text-secondary" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-text-primary">{file.name}</span>
          <button
            type="button"
            onClick={() => setFile(null)}
            aria-label="Remove file"
            className="flex size-10 shrink-0 items-center justify-center rounded-md text-text-tertiary transition-colors hover:bg-surface-sunken hover:text-text-primary"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <label className="flex cursor-pointer flex-col items-center rounded-lg border border-dashed border-border-strong bg-surface px-4 py-6 text-center transition-colors duration-fast hover:border-text-tertiary hover:bg-surface-raised focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[rgb(var(--prop-text))]">
          <Upload className="size-5 text-text-tertiary" aria-hidden="true" />
          <span className="mt-2 text-sm font-medium text-text-primary">
            {isNative ? 'Or choose a file' : 'Choose the slip'}
          </span>
          <span className="mt-0.5 text-xs text-text-tertiary">PDF, JPG, PNG or HEIC, up to 5 MB</span>
          <input
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/heic,image/heic-sequence"
            className="sr-only"
            onChange={e => {
              const f = e.target.files?.[0] ?? null
              if (f && f.size > 5 * 1024 * 1024) {
                setError('File is larger than 5 MB')
                return
              }
              setError(null)
              setFile(f)
            }}
          />
        </label>
      )}
    </div>
  )
}
