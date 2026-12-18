'use client'

import { useState } from 'react'
import { Building2, ChevronDown, Check, Copy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DraftUploadForm } from './draft-upload-form'
import { PendingDraftCard } from './pending-draft-card'

interface BankDetails {
  bank_name:           string | null
  bank_branch:         string | null
  bank_account_name:   string | null
  bank_account_number: string | null
  bank_swift_code:     string | null
  bank_instructions:   string | null
}

interface PendingDraft {
  id:                  string
  amount:              number   // pesewas
  draft_number:        string | null
  created_at:          string
}

interface Props {
  bookingId:    string
  balance:      number          // pesewas
  bankDetails:  BankDetails
  pending:      PendingDraft | null
  /** Kept for callers; the colour now comes from <PropertyTheme>. */
  color?:       string
}

export function BankDepositSection({ bookingId, balance, bankDetails, pending }: Props) {
  const [open, setOpen] = useState(!!pending)

  if (balance <= 0 && !pending) return null
  if (!bankDetails.bank_name || !bankDetails.bank_account_name || !bankDetails.bank_account_number) return null

  const subLabel = pending ? 'One deposit slip is waiting to be checked' : 'Deposit at the bank, then upload the slip'

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-surface">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-controls="bank-deposit-panel"
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-fast hover:bg-surface-raised"
      >
        <Building2 className="size-5 shrink-0 text-text-secondary" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium text-text-primary">Pay by bank deposit</span>
          <span className="mt-0.5 block text-[13px] text-text-tertiary">{subLabel}</span>
        </span>
        <ChevronDown
          className={cn('size-4 shrink-0 text-text-tertiary transition-transform duration-200 ease-out motion-reduce:transition-none', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div id="bank-deposit-panel" className="border-t border-border-muted">
          {pending ? (
            <PendingDraftCard pending={pending} />
          ) : (
            <>
              <BankDetailsBlock details={bankDetails} />
              <div className="border-t border-border-muted px-4 pb-1 pt-4">
                <h3 className="font-sans text-[15px] font-semibold text-text-primary">Upload your deposit slip</h3>
                <p className="mt-0.5 text-[13px] text-text-secondary">Once you’ve paid at the bank, send us a photo or PDF of the slip.</p>
              </div>
              <DraftUploadForm
                bookingId={bookingId}
                defaultAmount={balance}
                defaultBank={bankDetails.bank_name ?? ''}
              />
            </>
          )}
        </div>
      )}
    </section>
  )
}

function BankDetailsBlock({ details }: { details: BankDetails }) {
  return (
    <div className="bg-surface-raised px-4 py-4">
      <h3 className="font-sans text-[13px] font-semibold text-text-secondary">Deposit to this account</h3>
      <dl className="mt-2 divide-y divide-border-muted">
        <Row label="Bank" value={details.bank_name!} />
        {details.bank_branch && <Row label="Branch" value={details.bank_branch} />}
        <Row label="Account name" value={details.bank_account_name!} />
        <Row label="Account number" value={details.bank_account_number!} copyable />
        {details.bank_swift_code && <Row label="SWIFT code" value={details.bank_swift_code} />}
      </dl>
      {details.bank_instructions && (
        <p className="mt-3 rounded-md border border-border-muted bg-surface px-3 py-2.5 text-[13px] leading-5 text-text-secondary">
          {details.bank_instructions}
        </p>
      )}
    </div>
  )
}

function Row({ label, value, copyable }: { label: string; value: string; copyable?: boolean }) {
  const [copied, setCopied] = useState(false)
  function copy() {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 py-1.5">
      <dt className="text-[13px] text-text-tertiary">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1 text-right text-sm font-medium text-text-primary">
        <span className={cn('break-all', copyable && 'num tracking-wide')}>{value}</span>
        {copyable && (
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? 'Copied' : `Copy ${label.toLowerCase()}`}
            className="-mr-2 flex size-10 shrink-0 items-center justify-center rounded-md text-prop-text transition-colors hover:bg-surface-sunken"
          >
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          </button>
        )}
        {copyable && <span className="sr-only" aria-live="polite">{copied ? 'Copied' : ''}</span>}
      </dd>
    </div>
  )
}
