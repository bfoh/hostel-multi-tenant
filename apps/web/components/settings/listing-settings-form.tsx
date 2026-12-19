'use client'

import { useState, useRef } from 'react'
import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { SwitchField } from '@/components/ui/switch'
import { RadioGroup, RadioCard } from '@/components/ui/radio'
import { Alert } from '@/components/ui/feedback'
import { FormSection, FormGrid } from '@/components/ui/form-layout'
import { Money } from '@/components/ui/money'
import { toast } from '@/components/ui/toaster'
import { SettingsCard } from './settings-card'
import { bareRootDomain } from '@/lib/tenant/host-classification'

const GHANA_REGIONS = [
  'Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern',
  'Greater Accra', 'North East', 'Northern', 'Oti', 'Savannah',
  'Upper East', 'Upper West', 'Volta', 'Western', 'Western North',
]

interface Category {
  id:        string
  name:      string
  base_rate: number
  rate_unit: string
}

interface Props {
  slug:                       string
  initialListed:              boolean
  initialOnlineBookingEnabled: boolean
  initialPaymentMode:         'online' | 'pay_at_hostel'
  initialCity:                string | null
  initialRegion:              string | null
  hasPayoutAccount:           boolean
  categories:                 Category[]
  isHotel?:                   boolean
}

export function ListingSettingsForm({
  slug, initialListed, initialOnlineBookingEnabled, initialPaymentMode, initialCity, initialRegion, hasPayoutAccount, categories, isHotel,
}: Props) {
  const nounSingular = isHotel ? 'hotel' : 'hostel'
  const [listed,              setListed]              = useState(initialListed)
  const [onlineBookingEnabled, setOnlineBookingEnabled] = useState(initialOnlineBookingEnabled)
  const [paymentMode,         setPaymentMode]          = useState(initialPaymentMode)
  const [city,                setCity]                 = useState(initialCity ?? '')
  const [region,              setRegion]               = useState(initialRegion ?? '')
  const [saving,              setSaving]               = useState(false)
  const [error,               setError]                = useState('')
  // What the server last saved, so we can tell whether anything is unsaved.
  const [savedState, setSavedState] = useState({
    listed: initialListed, onlineBookingEnabled: initialOnlineBookingEnabled, paymentMode: initialPaymentMode,
    city: initialCity ?? '', region: initialRegion ?? '',
  })
  const current = { listed, onlineBookingEnabled, paymentMode, city, region }
  const dirty = (Object.keys(savedState) as (keyof typeof savedState)[]).some((k) => savedState[k] !== current[k])

  // Keep a focused control clear of the unsaved-changes bar (and the phone
  // tab bar under it): if it would end up underneath, centre it instead.
  const barRef = useRef<HTMLDivElement>(null)
  function keepFocusVisible(e: React.FocusEvent<HTMLDivElement>) {
    const bar = barRef.current
    if (!bar) return
    const r = (e.target as HTMLElement).getBoundingClientRect()
    if (r.bottom > bar.getBoundingClientRect().top - 8) (e.target as HTMLElement).scrollIntoView({ block: 'center' })
  }

  function discard() {
    setListed(savedState.listed); setOnlineBookingEnabled(savedState.onlineBookingEnabled)
    setPaymentMode(savedState.paymentMode); setCity(savedState.city); setRegion(savedState.region); setError('')
  }

  async function save() {
    setSaving(true); setError('')
    try {
      const res = await fetch('/api/settings/listing', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listed_publicly:        listed,
          online_booking_enabled: onlineBookingEnabled,
          booking_payment_mode:   paymentMode,
          address_city:           city.trim() || null,
          address_region:         region || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : data.message ?? 'Failed to save')
      setSavedState({ ...current })
      toast.success('Listing saved')
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const marketplaceUrl = `https://${bareRootDomain(process.env.NEXT_PUBLIC_APP_DOMAIN ?? 'gh-hostels.com')}/listing/${slug}`

  return (
    <div onFocusCapture={keepFocusVisible}>
    <SettingsCard
      hint={
        error ? <span role="alert" className="text-danger">{error}</span>
        : dirty ? 'You have unsaved changes. Nothing changes on your listing until you save.'
        : 'All changes saved. Switches and choices here take effect only when you save.'
      }
      footer={<Button type="button" loading={saving} disabled={!dirty} onClick={save}>Save listing</Button>}
    >
      <FormSection layout="split" title="Visibility" description="Whether guests can find you on the Beddilo marketplace. Takes effect when you save.">
        <SwitchField
          label="List on the Beddilo marketplace"
          description="Guests can find and book your rooms directly, free, even after your trial ends."
          checked={listed}
          onCheckedChange={(v) => setListed(v)}
        />
        {listed && (
          <a
            href={marketplaceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 w-fit items-center gap-1 text-[13px] font-medium text-brand-text underline-offset-4 hover:underline md:min-h-0"
          >
            View your public listing <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        )}
        <SwitchField
          label="Accept online bookings"
          description={`Turn this off to pause new online bookings without unlisting your ${nounSingular}. Rooms stay visible but show as unavailable, which gives you time to allocate rooms after a rush of offline bookings.`}
          checked={onlineBookingEnabled}
          onCheckedChange={(v) => setOnlineBookingEnabled(v)}
        />
        {!onlineBookingEnabled && (
          <Alert tone="warning">
            {savedState.onlineBookingEnabled
              ? 'Online booking will pause when you save. Guests who visit your booking page will see that no rooms are available and will be asked to contact you.'
              : 'Online booking is paused. Guests who visit your booking page see that no rooms are available and are asked to contact you.'}
          </Alert>
        )}
      </FormSection>

      <FormSection layout="split" title="Guest checkout" description="How guests pay when they book from your public listing.">
        {paymentMode === 'online' && !hasPayoutAccount && (
          <Alert
            tone="warning"
            title="Online payment isn’t active yet"
            action={
              <Button asChild variant="secondary" size="sm">
                <Link href="/settings/payouts">Connect payout account</Link>
              </Button>
            }
          >
            Until you connect a payout account, guests reserve and pay you at the {nounSingular}.
          </Alert>
        )}
        <RadioGroup
          name="payment_mode"
          legend="Payment"
          hideLegend
          layout="cards"
          columns={1}
          value={paymentMode}
          onValueChange={(v) => setPaymentMode(v as 'online' | 'pay_at_hostel')}
        >
          <RadioCard
            value="online"
            disabled={!hasPayoutAccount}
            label="Pay online when booking"
            description={`Guests pay through Paystack when they book, into your payout account.${!hasPayoutAccount ? ' Connect a payout account first to turn this on.' : ''}`}
          />
          <RadioCard
            value="pay_at_hostel"
            label={`Reserve now, pay at the ${nounSingular}`}
            description="The booking is confirmed at once with no online payment. Guests pay when they arrive."
          />
        </RadioGroup>
      </FormSection>

      <FormSection layout="split" title="Location" description="Used for search and filters on the marketplace.">
        <FormGrid>
          <Field label="City or area">
            <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Kumasi" maxLength={100} />
          </Field>
          <Field label="Region">
            <NativeSelect value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Choose a region">
              {GHANA_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </NativeSelect>
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection layout="split" title="Prices" description="Room prices shown on your listing.">
        {categories.length === 0 ? (
          <p className="text-sm text-text-secondary">
            No room types yet. <Link href="/rooms/categories" className="font-medium text-brand-text underline-offset-4 hover:underline">Add room types</Link> to show prices.
          </p>
        ) : (
          // A plain list, no box: it already sits inside the settings card
          <div>
            <ul className="divide-y divide-border-muted border-y border-border-muted">
              {categories.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <span className="min-w-0 truncate text-text-primary">{c.name}</span>
                  <span className="shrink-0 text-text-secondary">
                    <Money value={c.base_rate} className="font-medium text-text-primary" /> / {c.rate_unit}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Link href="/rooms/categories" className="inline-flex min-h-11 w-fit items-center text-[13px] font-medium text-brand-text underline-offset-4 hover:underline md:min-h-0">
          Edit prices
        </Link>
      </FormSection>
    </SettingsCard>

    {/* Unsaved-changes bar: fixed above the phone tab bar (and the safe
        area); sticky at the bottom of the content column on desktop. */}
    {dirty && (
      <>
        <div aria-hidden="true" className="h-24 lg:hidden" />
        <div
          ref={barRef}
          data-sticky-footer=""
          role="region"
          aria-label="Unsaved changes"
          className="fixed inset-x-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-30 border-t border-border bg-surface px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] lg:sticky lg:inset-x-auto lg:bottom-0 lg:mt-6 lg:border-0 lg:bg-background lg:px-0 lg:pb-6 lg:pt-3 lg:shadow-none"
        >
          <div className="flex min-w-0 items-center gap-3 lg:rounded-lg lg:border lg:border-border lg:bg-surface lg:px-5 lg:py-3 lg:shadow-md">
            <p className="min-w-0 flex-1 text-sm text-text-secondary">
              <span className="font-medium text-text-primary">Unsaved changes</span>
              <span className="hidden sm:inline"> to your listing</span>
            </p>
            <Button type="button" variant="ghost" onClick={discard} disabled={saving}>Discard</Button>
            <Button type="button" loading={saving} onClick={save}>Save</Button>
          </div>
        </div>
      </>
    )}
    </div>
  )
}
