'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { FormSection } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/feedback'
import { Money } from '@/components/ui/money'
import { toast } from '@/components/ui/toaster'
import { inclusiveTaxBreakdown } from '@/lib/tax/ghana'
import type { TenantTaxDetails } from '@/lib/tax/settings'
import { SettingsCard } from './settings-card'

const EXAMPLE = 100_00 // GH₵100.00, in pesewas

export function TaxSettingsForm({ initial, isHotel = false }: { initial: TenantTaxDetails; isHotel?: boolean }) {
  const router = useRouter()
  const [tin, setTin] = useState(initial.tin ?? '')
  const [vatRegistered, setVatRegistered] = useState(initial.vatRegistered)
  const [vatNumber, setVatNumber] = useState(initial.vatNumber ?? '')
  const [tourismLevy, setTourismLevy] = useState(initial.tourismLevy)
  const [gtaLicence, setGtaLicence] = useState(initial.gtaLicence ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tinError, setTinError] = useState<string | null>(null)

  const example = inclusiveTaxBreakdown(EXAMPLE, { vatRegistered, tourismLevy })

  async function save() {
    setError(null)
    setTinError(null)
    if (vatRegistered && !tin.trim()) {
      setTinError('Enter your TIN. A VAT invoice must show it.')
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/settings/tax', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tin,
          is_vat_registered: vatRegistered,
          vat_reg_number: vatNumber,
          charges_tourism_levy: tourismLevy,
          gta_license_number: gtaLicence,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        const message = typeof data?.error === 'string' ? data.error : 'The tax settings couldn’t be saved. Try again.'
        if (data?.field === 'tin') setTinError(message)
        else setError(message)
        return
      }
      toast.success('Tax settings saved', 'New invoices show them straight away.')
      router.refresh()
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
    {isHotel && (
      <Alert
        tone={initial.tin ? 'info' : 'warning'}
        title={initial.tin ? 'On by default for hotels and apartments' : 'Add your TIN'}
        className="mb-4"
      >
        {initial.tin
          ? 'Hotels and apartments must have a TIN, be registered for VAT and be licensed by the Ghana Tourism Authority, so VAT and the Tourism Levy are switched on for your invoices.'
          : 'Hotels and apartments must have a TIN, be registered for VAT and be licensed by the Ghana Tourism Authority. VAT and the Tourism Levy are switched on for your invoices; add your TIN below so it prints on them.'}
      </Alert>
    )}
    <SettingsCard
      hint="Only turn these on if you are registered. Charging VAT without being registered is not allowed."
      footer={<Button onClick={save} loading={saving}>Save tax settings</Button>}
    >
      <FormSection
        layout="split"
        title="Tax number"
        description="Your Ghana Revenue Authority TIN. It is printed on every invoice."
      >
        <Field label="TIN" optional={!vatRegistered} required={vatRegistered} error={tinError ?? undefined}>
          <Input value={tin} onChange={(e) => setTin(e.target.value)} placeholder="e.g. C0012345678" autoComplete="off" />
        </Field>
      </FormSection>

      <FormSection
        layout="split"
        title="VAT, NHIL and GETFund"
        description="For businesses registered for VAT with GRA. Invoices show VAT 15%, NHIL 2.5% and GETFund 2.5%, each worked out on the price before tax, as the VAT Act 2025 requires."
      >
        <Toggle checked={vatRegistered} onChange={setVatRegistered} label="We are registered for VAT" />
        {vatRegistered && (
          <Field label="VAT registration number" optional help="Leave empty if GRA uses your TIN for VAT.">
            <Input value={vatNumber} onChange={(e) => setVatNumber(e.target.value)} autoComplete="off" />
          </Field>
        )}
      </FormSection>

      <FormSection
        layout="split"
        title="Tourism Levy"
        description="For businesses registered with the Ghana Tourism Authority (hotels, guest houses, lodges). Invoices show the 1% Tourism Levy on the price before tax."
      >
        <Toggle checked={tourismLevy} onChange={setTourismLevy} label="We are registered with the Ghana Tourism Authority" />
        {tourismLevy && (
          <Field label="GTA licence number" optional>
            <Input value={gtaLicence} onChange={(e) => setGtaLicence(e.target.value)} autoComplete="off" />
          </Field>
        )}
      </FormSection>

      <FormSection
        layout="split"
        title="How it looks on an invoice"
        description="Your prices don’t change. The guest pays the same; the invoice shows how much of it is tax."
      >
        <div className="rounded-md border border-border-muted bg-surface-raised p-4 text-sm">
          <p className="mb-3 text-[13px] text-text-tertiary">A booking of GH₵100.00</p>
          {example.totalTax === 0 ? (
            <p className="text-text-secondary">No tax lines. The invoice shows the total only.</p>
          ) : (
            <dl className="space-y-1.5">
              <Row label="Price before tax" value={example.net} />
              {vatRegistered && <Row label="NHIL (2.5%)" value={example.nhil} />}
              {vatRegistered && <Row label="GETFund (2.5%)" value={example.getfund} />}
              {vatRegistered && <Row label="VAT (15%)" value={example.vat} />}
              {tourismLevy && <Row label="Tourism Levy (1%)" value={example.tourismLevy} />}
              <div className="flex justify-between border-t border-border pt-2 font-semibold text-text-primary">
                <dt>Total paid</dt>
                <dd><Money value={example.total} /></dd>
              </div>
            </dl>
          )}
        </div>
      </FormSection>

      {error && <Alert tone="danger" className="mb-6">{error}</Alert>}
    </SettingsCard>
    </>
  )
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between text-text-secondary">
      <dt>{label}</dt>
      <dd><Money value={value} /></dd>
    </div>
  )
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-md border border-border px-3 py-2.5 text-sm text-text-primary">
      <span>{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  )
}
