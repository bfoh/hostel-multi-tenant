'use client'

import { useEffect, useId, useRef } from 'react'
import { Banknote, Wallet, Clock, Plus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, IconButton } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { MoneyInput } from '@/components/ui/money-input'
import { Money } from '@/components/ui/money'
import { PAYMENT_METHOD_OPTIONS, type PaymentMethod } from '@/lib/payments/methods'

export type PaymentType = 'full' | 'part' | 'later'

export interface PaymentSplitRow {
  method:    PaymentMethod
  amountGHS: string // raw text input value, GH₵ — converted to pesewas by derivePayments()
}

export interface PaymentSplitValue {
  type: PaymentType
  rows: PaymentSplitRow[]
}

export function defaultPaymentSplitValue(): PaymentSplitValue {
  return { type: 'later', rows: [] }
}

/** The {method, amount} pesewas array the booking/extend-stay APIs expect, or undefined for 'later'. */
export function derivePayments(value: PaymentSplitValue): { method: PaymentMethod; amount: number }[] | undefined {
  if (value.type === 'later') return undefined
  return value.rows
    .map((r) => ({ method: r.method, amount: Math.round((Number(r.amountGHS) || 0) * 100) }))
    .filter((r) => r.amount > 0)
}

export function paymentSplitSum(value: PaymentSplitValue): number {
  return (derivePayments(value) ?? []).reduce((s, r) => s + r.amount, 0)
}

/** Whether the current split is submittable against the given amount due (pesewas). */
export function isPaymentSplitValid(value: PaymentSplitValue, totalDue: number): boolean {
  if (value.type === 'later') return true
  const sum = paymentSplitSum(value)
  if (sum <= 0) return false
  if (value.type === 'full') return Math.abs(sum - totalDue) <= 1 // 1 pesewa rounding tolerance
  return sum < totalDue // 'part'
}

const TYPE_OPTIONS: Array<{ value: PaymentType; label: string; icon: typeof Banknote }> = [
  { value: 'full',  label: 'Full',  icon: Banknote },
  { value: 'part',  label: 'Part',  icon: Wallet },
  { value: 'later', label: 'Later', icon: Clock },
]

/**
 * Payment type (Full / Part / Later) + split-across-methods entry, ported
 * from AMP Lodge's booking form. Shared by the booking-creation form and
 * the extend-stay form so there's one implementation of "how did the guest
 * pay, possibly across several methods" instead of two near-identical ones.
 */
export function PaymentSplitInput({
  totalDue,
  value,
  onChange,
}: {
  /** Amount due, in pesewas. */
  totalDue: number
  value:    PaymentSplitValue
  onChange: (v: PaymentSplitValue) => void
}) {
  function setType(type: PaymentType) {
    if (type === 'later') {
      onChange({ type, rows: [] })
    } else if (value.rows.length === 0) {
      // Full pre-fills the full amount so the common case is a single click;
      // Part starts blank since there's no sensible default partial amount.
      onChange({ type, rows: [{ method: 'cash', amountGHS: type === 'full' ? (totalDue / 100).toFixed(2) : '' }] })
    } else {
      onChange({ ...value, type })
    }
  }

  // "Full" means the whole total. When the total changes after Full was
  // picked (more nights, another room, a discount), the amount follows it:
  // one method gets the whole total; with several, the last one takes what
  // the others don't cover.
  const lastTotal = useRef(totalDue)
  useEffect(() => {
    if (lastTotal.current === totalDue) return
    lastTotal.current = totalDue
    if (value.type !== 'full' || value.rows.length === 0) return
    const others = value.rows
      .slice(0, -1)
      .reduce((sum, r) => sum + Math.round((Number(r.amountGHS) || 0) * 100), 0)
    const last = Math.max(0, totalDue - others)
    const rows = value.rows.map((r, i) =>
      i === value.rows.length - 1 ? { ...r, amountGHS: (last / 100).toFixed(2) } : r,
    )
    onChange({ ...value, rows })
  }, [totalDue, value, onChange])

  function updateRow(index: number, patch: Partial<PaymentSplitRow>) {
    onChange({ ...value, rows: value.rows.map((r, i) => (i === index ? { ...r, ...patch } : r)) })
  }

  function addRow() {
    onChange({ ...value, rows: [...value.rows, { method: 'cash', amountGHS: '' }] })
  }

  function removeRow(index: number) {
    onChange({ ...value, rows: value.rows.filter((_, i) => i !== index) })
  }

  const uid = useId()
  const sum = paymentSplitSum(value)
  const remaining = totalDue - sum

  function onTypeKey(e: React.KeyboardEvent, i: number) {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const next = TYPE_OPTIONS[(i + dir + TYPE_OPTIONS.length) % TYPE_OPTIONS.length]
    setType(next.value)
    const group = e.currentTarget.parentElement
    ;(group?.querySelector<HTMLButtonElement>(`[data-value="${next.value}"]`))?.focus()
  }

  return (
    <div className="space-y-4">
      <div>
        <p id={`${uid}-type`} className="mb-1.5 text-sm font-medium text-text-primary">
          How are they paying?
        </p>
        <div role="radiogroup" aria-labelledby={`${uid}-type`} className="grid grid-cols-3 gap-2">
          {TYPE_OPTIONS.map((opt, i) => {
            const Icon = opt.icon
            const active = value.type === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                data-value={opt.value}
                onClick={() => setType(opt.value)}
                onKeyDown={(e) => onTypeKey(e, i)}
                className={cn(
                  'flex min-h-11 items-center justify-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors duration-fast',
                  active
                    ? 'border-brand bg-brand-subtle text-brand ring-1 ring-brand'
                    : 'border-border-input bg-surface text-text-secondary hover:border-text-tertiary hover:text-text-primary',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {value.type !== 'later' && (
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-sm font-medium text-text-primary">Payment method</legend>
          {value.rows.map((row, i) => (
            <div key={i} className="flex items-center gap-2">
              <Select
                value={row.method}
                onValueChange={(v) => updateRow(i, { method: v as PaymentMethod })}
                options={PAYMENT_METHOD_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                aria-label={value.rows.length > 1 ? `Method ${i + 1}` : 'Method'}
                className="min-w-0 flex-1"
              />
              <div className="min-w-0 flex-1">
                <MoneyInput
                  value={row.amountGHS}
                  onChange={(e) => updateRow(i, { amountGHS: e.target.value })}
                  aria-label={value.rows.length > 1 ? `Amount ${i + 1}` : 'Amount'}
                />
              </div>
              {value.rows.length > 1 && (
                <IconButton
                  type="button"
                  variant="ghost"
                  label={`Remove method ${i + 1}`}
                  icon={<X />}
                  onClick={() => removeRow(i)}
                />
              )}
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <Button type="button" variant="ghost" size="sm" leadingIcon={<Plus />} onClick={addRow} className="-ml-2 min-h-11 md:min-h-8">
              Add another method
            </Button>
            {totalDue > 0 && (
              <p
                aria-live="polite"
                className={cn('text-[13px]', remaining === 0 ? 'text-success' : remaining < 0 ? 'text-danger' : 'text-text-tertiary')}
              >
                {remaining > 0 && <>Still to pay: <Money value={remaining} /></>}
                {remaining < 0 && <>Over by <Money value={-remaining} /></>}
                {remaining === 0 && 'Fully covered'}
              </p>
            )}
          </div>
        </fieldset>
      )}
    </div>
  )
}
