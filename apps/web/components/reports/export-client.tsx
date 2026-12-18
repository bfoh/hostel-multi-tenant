'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { DatePicker } from '@/components/ui/date-picker'
import { FormSection, FormGrid } from '@/components/ui/form-layout'
import { toast } from '@/components/ui/toaster'

const ENTITIES = [
  { value: 'bookings',    label: 'Bookings',     desc: 'All bookings with occupant, room, and payment info' },
  { value: 'occupants',   label: 'Occupants',    desc: 'All occupant profiles with academic details' },
  { value: 'payments',    label: 'Payments',     desc: 'All payment records with booking references' },
  { value: 'maintenance', label: 'Maintenance',  desc: 'All maintenance requests by status and category' },
  { value: 'expenses',    label: 'Expenses',     desc: 'All operational expenses by category' },
]

export function ExportClient() {
  const [from, setFrom]         = useState('')
  const [to, setTo]             = useState('')
  const [loading, setLoading]   = useState<string | null>(null)

  async function download(entity: string) {
    setLoading(entity)
    try {
      const params = new URLSearchParams({ entity })
      if (from) params.set('from', from)
      if (to)   params.set('to', to)
      const res = await fetch(`/api/export?${params}`)
      if (!res.ok) throw new Error('Export failed')
      const blob = await res.blob()
      const url  = URL.createObjectURL(blob)
      const a    = document.createElement('a')
      a.href     = url
      a.download = res.headers.get('content-disposition')?.match(/filename="(.+)"/)?.[1] ?? `${entity}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Export failed', 'Try again in a moment.')
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="flex max-w-form flex-col gap-6">
      <FormSection
        title="Date range"
        description="Optional. Leave empty to export everything."
        actions={
          (from || to) ? (
            <Button variant="ghost" size="sm" onClick={() => { setFrom(''); setTo('') }}>
              Clear dates
            </Button>
          ) : undefined
        }
      >
        <FormGrid>
          <Field label="From">
            <DatePicker value={from} onValueChange={setFrom} max={to || undefined} placeholder="Any date" />
          </Field>
          <Field label="To">
            <DatePicker value={to} onValueChange={setTo} min={from || undefined} placeholder="Any date" />
          </Field>
        </FormGrid>
      </FormSection>

      <Card>
        <ul className="divide-y divide-border-muted">
          {ENTITIES.map((e) => (
            <li key={e.value} className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-text-primary">{e.label}</p>
                <p className="mt-0.5 text-[13px] text-text-tertiary">{e.desc}</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Download />}
                loading={loading === e.value}
                onClick={() => download(e.value)}
                aria-label={`Download ${e.label} as CSV`}
              >
                Download
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
