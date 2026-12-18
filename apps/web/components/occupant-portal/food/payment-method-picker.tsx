'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Banknote, Loader2, Smartphone } from 'lucide-react'
import { haptics } from '@/lib/native/haptics'
import { formatMoney } from '@/lib/format'
import { RadioGroup, RadioCard } from '@/components/ui/radio'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'
import { StickyActionBar } from '@/components/ui/mobile-nav'

export function PaymentMethodPicker({ total, onlineEnabled }: {
  /** Kept for callers; the colour now comes from <PropertyTheme>. */
  color?:        string
  total:         number   // pesewas
  onlineEnabled: boolean  // tenant has paystack subaccount
}) {
  const router = useRouter()
  const [method, setMethod] = useState<'online' | 'cash_on_pickup'>(onlineEnabled ? 'online' : 'cash_on_pickup')
  const [notes,  setNotes]  = useState('')
  const [busy,   setBusy]   = useState(false)
  const [err,    setErr]    = useState<string | null>(null)

  async function place() {
    setErr(null); setBusy(true)
    const res = await fetch('/api/occupant/food-orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payment_method: method, notes: notes || null }),
    })
    setBusy(false)
    if (!res.ok) {
      const j = await res.json().catch(() => null) as any
      setErr(j?.error ?? 'Order failed')
      haptics.error()
      return
    }
    const j = await res.json()
    haptics.success()
    if (method === 'online' && j.authorization_url) {
      window.location.href = j.authorization_url
    } else {
      router.push(`/occupant-portal/food/orders/${j.id}`)
    }
  }

  return (
    <div data-cart-actions="" className="space-y-6 pb-24 lg:pb-0">
      {/* Keep the note field clear of the Place order bar (73 px) + tab bar
          (WCAG 2.4.11). Focus scrolling is instant here: a smooth scroll
          leaves the field under the bar while it animates. */}
      <style>{`@media (max-width:1023.98px){html:has([data-cart-actions]){scroll-padding-bottom:calc(var(--tabbar-h,3.5rem) + env(safe-area-inset-bottom) + 73px + 24px);scroll-behavior:auto}}`}</style>
      <RadioGroup
        name="payment_method"
        legend="How will you pay?"
        value={method}
        onValueChange={(v) => setMethod(v as 'online' | 'cash_on_pickup')}
        layout="cards"
        columns={onlineEnabled ? 2 : 1}
      >
        {onlineEnabled && (
          <RadioCard
            value="online"
            icon={<Smartphone aria-hidden="true" />}
            label="Pay now"
            description="Mobile money, card or bank, through Paystack. The kitchen starts once it’s paid."
          />
        )}
        <RadioCard
          value="cash_on_pickup"
          icon={<Banknote aria-hidden="true" />}
          label="Pay when you collect"
          description="Cash at pickup. The kitchen starts straight away."
        />
      </RadioGroup>

      <Field label="Note for the kitchen" optional labelAction={<span className="num text-xs text-text-tertiary">{notes.length}/280</span>}>
        <Textarea
          value={notes}
          onChange={e => setNotes(e.target.value)}
          maxLength={280}
          rows={2}
          autoGrow
          className="resize-none focus:border-[rgb(var(--prop-text))] focus:ring-0 focus:shadow-[0_0_0_2px_rgb(var(--prop-text))]"
          placeholder="For example, no pepper, or extra sauce"
        />
      </Field>

      {err && <Alert tone="danger" role="alert" title="Your order didn’t go through">{err}</Alert>}

      <StickyActionBar aboveTabBar>
        <button
          type="button"
          onClick={place}
          disabled={busy || total === 0}
          aria-busy={busy || undefined}
          className="prop-btn prop-ring w-full lg:w-auto lg:min-w-56"
        >
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {method === 'online' ? 'Pay and place order' : 'Place order'}
          <span aria-hidden="true">·</span>
          <span className="num">{formatMoney(total)}</span>
        </button>
      </StickyActionBar>
    </div>
  )
}
