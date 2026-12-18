'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { SwitchField } from '@/components/ui/switch'
import { FormSection } from '@/components/ui/form-layout'

interface Props {
  tenant: {
    sms_enabled:   boolean
    email_enabled: boolean
    momo_enabled:  boolean
    inter_occupant_dm_enabled: boolean
  }
}

interface Toggle {
  key: keyof Props['tenant']
  label: string
  description: string
}

const TOGGLES: Toggle[] = [
  {
    key: 'sms_enabled',
    label: 'SMS notifications',
    description: 'Text occupants when a booking is confirmed, a payment arrives or rent is overdue.',
  },
  {
    key: 'email_enabled',
    label: 'Email notifications',
    description: 'Email invoices, receipts and booking confirmations.',
  },
  {
    key: 'momo_enabled',
    label: 'Mobile money payments',
    description: 'Accept MTN MoMo, Vodafone Cash and AirtelTigo through Paystack.',
  },
  {
    key: 'inter_occupant_dm_enabled',
    label: 'Resident-to-resident messaging',
    description: 'Let residents start private chats with each other in the resident portal. When off, residents can only message staff.',
  },
]

export function NotificationsForm({ tenant }: Props) {
  const router = useRouter()
  const [values, setValues] = useState({
    sms_enabled:   tenant.sms_enabled,
    email_enabled: tenant.email_enabled,
    momo_enabled:  tenant.momo_enabled,
    inter_occupant_dm_enabled: tenant.inter_occupant_dm_enabled,
  })
  const [saving, setSaving] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function toggle(key: keyof typeof values) {
    const next = { ...values, [key]: !values[key] }
    setValues(next)
    setSaving(key)
    setError(null)

    const res = await fetch('/api/settings/branding', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [key]: next[key] }),
    })

    if (!res.ok) {
      setValues(values) // revert
      const d = await res.json().catch(() => ({}))
      setError(d.error ?? 'Failed to save.')
    } else {
      router.refresh()
    }
    setSaving(null)
  }

  return (
    <div className="rounded-lg border border-border bg-surface">
      <div className="px-4 sm:px-6">
        <FormSection layout="split" title="Channels" description="Changes save as soon as you switch them." className="py-6 first:pt-6">
          <div className="flex flex-col divide-y divide-border-muted">
            {TOGGLES.map((t) => (
              <SwitchField
                key={t.key}
                className="py-3.5 first:pt-0 last:pb-0"
                label={t.label}
                description={t.description}
                checked={values[t.key]}
                disabled={saving === t.key}
                onCheckedChange={() => toggle(t.key)}
              />
            ))}
          </div>
          {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
        </FormSection>
      </div>
    </div>
  )
}
