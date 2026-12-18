'use client'

import { useEffect, useState } from 'react'
import { Check, FileText } from 'lucide-react'
import { Sheet, SheetContent, SheetFooter } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { Alert, Skeleton } from '@/components/ui/feedback'
import { DescriptionList } from '@/components/ui/description-list'
import { Money } from '@/components/ui/money'
import { toast } from '@/components/ui/toaster'
import { formatDate, formatMoney } from '@/lib/format'

export interface DraftRow {
  id:                  string
  amount:              number
  draft_number:        string | null
  draft_bank_name:     string | null
  draft_deposit_date:  string | null
  draft_note:          string | null
  draft_file_path:     string | null
  created_at:          string
  booking: {
    id:           string
    booking_ref:  string
    final_amount: number
    paid_amount:  number
    occupant:     { id: string; first_name: string; last_name: string; phone: string | null } | null
  }
}

/** Same endpoints the review panel always used; shared with the queue's row buttons. */
export async function approveDraft(id: string) {
  const res = await fetch(`/api/bank-drafts/${id}/approve`, { method: 'POST' })
  if (!res.ok) {
    const d = await res.json().catch(() => null)
    throw new Error(d?.error ?? 'Approve failed')
  }
}

export async function rejectDraft(id: string, reason: string) {
  const res = await fetch(`/api/bank-drafts/${id}/reject`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ reason }),
  })
  if (!res.ok) {
    const d = await res.json().catch(() => null)
    throw new Error(d?.error ?? 'Reject failed')
  }
}

interface Props {
  row:         DraftRow | null
  /** Open straight into the rejection step */
  startInReject?: boolean
  onClose:     () => void
  onProcessed: () => void
}

export function DraftReviewPanel({ row, startInReject = false, onClose, onProcessed }: Props) {
  return (
    <Sheet open={!!row} onOpenChange={(o) => { if (!o) onClose() }}>
      {row && (
        <SheetContent
          side="responsive"
          title="Review bank draft"
          description={`${[row.booking.occupant?.first_name, row.booking.occupant?.last_name].filter(Boolean).join(' ') || 'Resident'} · ${row.booking.booking_ref}`}
          bare
        >
          <PanelBody key={row.id} row={row} startInReject={startInReject} onClose={onClose} onProcessed={onProcessed} />
        </SheetContent>
      )}
    </Sheet>
  )
}

function PanelBody({ row, startInReject, onClose, onProcessed }: { row: DraftRow; startInReject: boolean; onClose: () => void; onProcessed: () => void }) {
  const [signedUrl, setSignedUrl]   = useState<string | null>(null)
  const [loadingUrl, setLoadingUrl] = useState(true)
  const [busy,      setBusy]        = useState<'approve' | 'reject' | null>(null)
  const [error,     setError]       = useState<string | null>(null)
  const [rejectMode, setRejectMode] = useState(startInReject)
  const [reason,    setReason]      = useState('')

  useEffect(() => {
    let cancelled = false
    fetch(`/api/bank-drafts/${row.id}/url`)
      .then(r => r.json())
      .then(d => { if (!cancelled) setSignedUrl(d?.url ?? null) })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoadingUrl(false) })
    return () => { cancelled = true }
  }, [row.id])

  const balance     = Math.max(0, row.booking.final_amount - row.booking.paid_amount)
  const overpayment = row.amount > balance
  const isPdf       = row.draft_file_path?.toLowerCase().endsWith('.pdf')

  async function approve() {
    setBusy('approve'); setError(null)
    try {
      await approveDraft(row.id)
      toast.success('Draft approved', `${formatMoney(row.amount)} added to ${row.booking.booking_ref}.`)
      onProcessed()
    } catch (e: any) {
      setError(e.message); setBusy(null)
    }
  }

  async function submitReject() {
    if (reason.trim().length < 3) { setError('Give a reason of at least 3 characters.'); return }
    setBusy('reject'); setError(null)
    try {
      await rejectDraft(row.id, reason.trim())
      toast.success('Draft rejected', 'The resident has been told why.')
      onProcessed()
    } catch (e: any) {
      setError(e.message); setBusy(null)
    }
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <div className="mb-4 overflow-hidden rounded-lg border border-border bg-surface-sunken">
          {signedUrl ? (
            isPdf ? (
              <iframe src={signedUrl} className="h-56 w-full" title="Bank draft preview" />
            ) : (
              <a href={signedUrl} target="_blank" rel="noreferrer" aria-label="Open the draft image in a new tab">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={signedUrl} className="h-56 w-full object-cover" alt="Uploaded bank draft" />
              </a>
            )
          ) : loadingUrl ? (
            <Skeleton className="h-56 w-full rounded-none" />
          ) : (
            <div className="flex h-56 flex-col items-center justify-center gap-2 text-[13px] text-text-tertiary">
              <FileText className="size-5" aria-hidden="true" />
              No preview available
            </div>
          )}
        </div>

        <div className="mb-4 rounded-lg border border-border px-4 py-3">
          <p className="text-[13px] text-text-secondary">Balance still owed on this booking</p>
          <p className="mt-0.5 text-lg font-semibold text-text-primary"><Money value={balance} /></p>
        </div>

        {overpayment && (
          <Alert tone="warning" className="mb-4" title="This is more than the balance">
            Approving leaves a credit of {formatMoney(row.amount - balance)} on the booking.
          </Alert>
        )}

        <DescriptionList
          items={[
            { label: 'Amount', value: <Money value={row.amount} className="font-medium" /> },
            { label: 'Draft number', value: row.draft_number ? <span className="ref-number">{row.draft_number}</span> : '—' },
            { label: 'Bank', value: row.draft_bank_name ?? '—' },
            { label: 'Deposited', value: row.draft_deposit_date ? formatDate(row.draft_deposit_date) : '—' },
            { label: 'Submitted', value: formatDate(row.created_at) },
          ]}
        />

        {row.draft_note && (
          <div className="mt-4">
            <p className="text-[13px] font-medium text-text-secondary">Note from the resident</p>
            <p className="mt-1 rounded-md bg-surface-sunken px-3 py-2 text-sm text-text-primary">{row.draft_note}</p>
          </div>
        )}

        {!rejectMode && (
          <p className="mt-4 text-[13px] text-text-tertiary">
            Approving records the payment on the booking, posts it to the books and sends the resident a confirmation.
          </p>
        )}

        {rejectMode && (
          <div className="mt-5">
            <Field label="Why are you rejecting it?" help="The resident sees this message.">
              <Textarea
                value={reason}
                onChange={e => setReason(e.target.value)}
                rows={3}
                maxLength={500}
                autoFocus
                placeholder="For example: the deposit isn’t on our bank statement"
              />
            </Field>
          </div>
        )}

        {error && <Alert tone="danger" className="mt-4">{error}</Alert>}
      </div>

      <SheetFooter>
        {!rejectMode ? (
          <>
            <Button variant="danger-outline" onClick={() => setRejectMode(true)}>Reject</Button>
            <Button onClick={approve} loading={busy === 'approve'} leadingIcon={<Check />}>
              Approve {formatMoney(row.amount)}
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={() => { if (startInReject) { onClose() } else { setRejectMode(false); setReason(''); setError(null) } }}>
              {startInReject ? 'Cancel' : 'Back'}
            </Button>
            <Button variant="danger" onClick={submitReject} loading={busy === 'reject'}>
              Reject draft
            </Button>
          </>
        )}
      </SheetFooter>
    </>
  )
}
