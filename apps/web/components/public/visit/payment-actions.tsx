'use client'

import { Loader2, CreditCard, Wallet } from 'lucide-react'
import { formatMoney } from '@/lib/format'

interface Props {
  amount:       number   // pesewas — used for button label
  loading:      boolean
  disabled?:    boolean
  method:       'online' | 'cash_at_pickup'
  onMethodChange: (m: 'online' | 'cash_at_pickup') => void
  onSubmit:     () => void
  cashLabel?:   string   // override default "Pay cash at pickup"
  /** Why the button is off ("Enter the weight to continue"), shown under it. */
  blockedReason?: string | null
}

export function WalkinPaymentActions({
  amount, loading, disabled, method, onMethodChange, onSubmit, cashLabel, blockedReason,
}: Props) {
  const off = disabled || loading || amount <= 0
  const options = [
    { key: 'online' as const, Icon: CreditCard, title: 'Pay online now', detail: 'Mobile Money, card or bank transfer, through Paystack' },
    { key: 'cash_at_pickup' as const, Icon: Wallet, title: cashLabel ?? 'Pay cash on pickup', detail: 'Pay staff in person' },
  ]
  return (
    <section className="rounded-[20px] bg-white p-5 ring-1 ring-bd-ink/[0.08] sm:p-6">
      <h2 className="font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">Payment</h2>
      <div role="radiogroup" aria-label="Payment" className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {options.map(({ key, Icon, title, detail }) => {
          const on = method === key
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onMethodChange(key)}
              disabled={loading}
              className={`prop-ring flex items-start gap-3 rounded-2xl p-4 text-left transition-colors ${
                on ? 'bg-prop-soft ring-2 ring-prop' : 'bg-white ring-1 ring-bd-ink/15 hover:ring-bd-ink/30'
              }`}
            >
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-prop-text" aria-hidden="true" />
              <span>
                <span className="block text-[15px] font-semibold text-bd-ink">{title}</span>
                <span className="mt-0.5 block text-[14px] leading-snug text-bd-slate">{detail}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-5 flex items-baseline justify-between border-t border-bd-ink/10 pt-4">
        <span className="text-[16px] font-semibold text-bd-ink">Total</span>
        <span className="bd-num font-display text-[22px] font-bold tracking-[-0.02em] text-bd-ink">{amount > 0 ? formatMoney(amount) : '—'}</span>
      </div>

      <button
        type="button"
        onClick={onSubmit}
        disabled={off}
        aria-describedby={off && blockedReason ? 'visit-blocked' : undefined}
        className="prop-btn prop-ring mt-4 w-full disabled:bg-bd-ink/10 disabled:text-bd-slate disabled:opacity-100"
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {loading
          ? (method === 'online' ? 'Opening payment…' : 'Reserving…')
          : (method === 'online'
              ? (amount > 0 ? `Pay ${formatMoney(amount)}` : 'Pay now')
              : 'Reserve and pay in person')}
      </button>

      {off && blockedReason && !loading ? (
        <p id="visit-blocked" className="mt-3 text-center text-[14px] font-medium text-bd-ink" aria-live="polite">
          {blockedReason}
        </p>
      ) : (
        <p className="mt-3 text-center text-[13px] text-bd-slate">
          {method === 'online'
            ? 'You’ll finish paying on Paystack’s secure page.'
            : 'Your booking is held. Pay staff when you arrive.'}
        </p>
      )}
    </section>
  )
}
