'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ExternalLink, Plus, Trash2 } from 'lucide-react'

import { Button, IconButton } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Input, InputGroup } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { CheckboxField } from '@/components/ui/checkbox'
import { Alert } from '@/components/ui/feedback'
import { formatTime } from '@/lib/format'

type RevenuePointType =
  | 'gym' | 'sports' | 'laundry' | 'cafeteria' | 'restaurant'
  | 'mini_mart' | 'parking' | 'printing' | 'other'

interface Props {
  pointId:        string
  type:           RevenuePointType
  publicEnabled:  boolean
  config:         Record<string, any>
  tenantSlug:     string
  paystackReady:  boolean
}

interface SportsCourt {
  id:          string
  name:        string
  hourly_rate: number   // pesewas
}

export function PublicConfigEditor({
  pointId,
  type,
  publicEnabled: initialEnabled,
  config: initialConfig,
  tenantSlug,
  paystackReady,
}: Props) {
  const router = useRouter()
  const [enabled, setEnabled] = useState(initialEnabled)
  const [config, setConfig]   = useState<Record<string, any>>(initialConfig ?? {})
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<number | null>(null)

  function patch(part: Record<string, any>) {
    setConfig((c) => ({ ...c, ...part }))
  }

  async function save() {
    setSaving(true); setError(null)
    try {
      const res = await fetch(`/api/revenue-points/${pointId}/public-config`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ public_enabled: enabled, public_config: config }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Save failed')
      setSavedAt(Date.now())
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  // Absolute URL needs the browser's origin; set it after mount so the
  // server and first client render match (this was a hydration warning).
  const path = `/visit/${tenantSlug}/${pointId}`
  const [visitUrl, setVisitUrl] = useState(path)
  useEffect(() => { setVisitUrl(`${window.location.origin}${path}`) }, [path])

  return (
    <Card>
      <CardHeader
        actions={
          <label className="flex cursor-pointer items-center gap-2 text-sm text-text-secondary">
            <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Walk-in page on" />
            {enabled ? 'On' : 'Off'}
          </label>
        }
      >
        <CardTitle as="h2">Walk-in page</CardTitle>
        <CardDescription>The page customers open by scanning this point’s QR code.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {!paystackReady && (
          <Alert tone="warning">Connect a payout bank in Settings, then Payouts, before taking walk-in payments.</Alert>
        )}

        <div className="flex flex-col gap-4">
          {type === 'gym' && <GymFields config={config} patch={patch} />}
          {type === 'sports' && <SportsFields config={config} patch={patch} />}
          {type === 'laundry' && <LaundryFields config={config} patch={patch} />}
          {(type === 'restaurant' || type === 'cafeteria') && (
            <RestaurantFields config={config} patch={patch} />
          )}
          {!['gym','sports','laundry','restaurant','cafeteria'].includes(type) && (
            <p className="text-sm text-text-tertiary">
              Walk-in ordering isn’t available for this kind of revenue point yet.
            </p>
          )}
        </div>

        <Field label="Public link">
          <div className="flex items-center gap-2">
            <Input readOnly value={visitUrl} onFocus={(e) => e.currentTarget.select()} className="text-[13px] text-text-secondary" />
            <Button variant="secondary" leadingIcon={<ExternalLink />} asChild>
              <a href={visitUrl} target="_blank" rel="noopener noreferrer">Open</a>
            </Button>
          </div>
        </Field>

        {error && <Alert tone="danger">{error}</Alert>}

        <div className="flex items-center justify-between gap-3 border-t border-border-muted pt-4">
          <p className="text-[13px] text-text-tertiary">
            {savedAt ? `Saved at ${formatTime(new Date(savedAt))}` : 'Changes aren’t saved until you press Save.'}
          </p>
          <Button loading={saving} onClick={save}>Save</Button>
        </div>
      </CardContent>
    </Card>
  )
}

/* ── Type-specific fields ──────────────────────────────────────────────── */

function NumberField({
  label, value, onChange, step = '1', hint, prefix,
}: {
  label: string
  value: number | undefined
  onChange: (n: number) => void
  step?: string
  hint?: string
  prefix?: string
}) {
  const input = (
    <Input
      type="number"
      inputMode="decimal"
      step={step}
      min={0}
      value={value ?? ''}
      onChange={(e) => onChange(Number(e.target.value))}
      className="num"
    />
  )
  return (
    <Field label={label} help={hint}>
      {prefix ? <InputGroup prefix={prefix}>{input}</InputGroup> : input}
    </Field>
  )
}

function pesewasToGHS(p: number | undefined) {
  return p !== undefined && Number.isFinite(p) ? p / 100 : undefined
}

function GymFields({
  config,
  patch,
}: {
  config: Record<string, any>
  patch: (p: Record<string, any>) => void
}) {
  return (
    <NumberField
      label="Day pass price"
      value={pesewasToGHS(config.day_pass_price)}
      onChange={(n) => patch({ day_pass_price: Math.round(n * 100) })}
      step="0.50"
      prefix="GH₵"
      hint="Single visit, valid for 24 hours from purchase."
    />
  )
}

function LaundryFields({
  config,
  patch,
}: {
  config: Record<string, any>
  patch: (p: Record<string, any>) => void
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <NumberField
        label="Rate per kg"
        value={pesewasToGHS(config.rate_per_kg)}
        onChange={(n) => patch({ rate_per_kg: Math.round(n * 100) })}
        step="0.50"
        prefix="GH₵"
      />
      <NumberField
        label="Minimum charge"
        value={pesewasToGHS(config.min_charge)}
        onChange={(n) => patch({ min_charge: Math.round(n * 100) })}
        step="0.50"
        prefix="GH₵"
        hint="Charged when weight × rate comes to less."
      />
      <NumberField
        label="Turnaround (hours)"
        value={config.turnaround_hours}
        onChange={(n) => patch({ turnaround_hours: Math.round(n) })}
        hint="The pickup time customers are told to expect."
      />
    </div>
  )
}

function SportsFields({
  config,
  patch,
}: {
  config: Record<string, any>
  patch: (p: Record<string, any>) => void
}) {
  const courts: SportsCourt[] = Array.isArray(config.courts) ? config.courts : []

  function setCourts(next: SportsCourt[]) {
    patch({ courts: next })
  }

  function addCourt() {
    setCourts([
      ...courts,
      { id: `court-${Date.now().toString(36)}`, name: `Court ${courts.length + 1}`, hourly_rate: 0 },
    ])
  }

  function updateCourt(i: number, part: Partial<SportsCourt>) {
    const next = [...courts]
    next[i] = { ...next[i], ...part }
    setCourts(next)
  }

  function removeCourt(i: number) {
    setCourts(courts.filter((_, idx) => idx !== i))
  }

  return (
    <div className="flex flex-col gap-4">
      <NumberField
        label="Shortest booking (minutes)"
        value={config.min_minutes ?? 60}
        onChange={(n) => patch({ min_minutes: Math.max(15, Math.round(n)) })}
        step="15"
      />

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-text-primary">Courts</p>
          <Button size="sm" variant="secondary" className="max-md:h-11" leadingIcon={<Plus />} onClick={addCourt}>Add court</Button>
        </div>
        {courts.length === 0 ? (
          <p className="rounded-md border border-dashed border-border-strong px-3 py-4 text-center text-sm text-text-tertiary">
            No courts yet. Add at least one before turning the page on.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {courts.map((c, i) => (
              <div key={c.id} className="flex items-center gap-2">
                <Input
                  aria-label="Court name"
                  value={c.name}
                  onChange={(e) => updateCourt(i, { name: e.target.value })}
                  placeholder="Court name"
                />
                <div className="w-36 shrink-0">
                  <InputGroup prefix="GH₵">
                    <Input
                      aria-label={`Hourly rate for ${c.name}`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step={0.5}
                      value={c.hourly_rate / 100}
                      onChange={(e) => updateCourt(i, { hourly_rate: Math.round(Number(e.target.value) * 100) })}
                      className="num"
                    />
                  </InputGroup>
                </div>
                <IconButton label={`Remove ${c.name}`} icon={<Trash2 />} variant="danger-ghost" className="max-md:size-11" onClick={() => removeCourt(i)} />
              </div>
            ))}
            <p className="text-[13px] text-text-tertiary">Rate per hour, charged by the half-hour.</p>
          </div>
        )}
      </div>
    </div>
  )
}

function RestaurantFields({
  config,
  patch,
}: {
  config: Record<string, any>
  patch: (p: Record<string, any>) => void
}) {
  const tables: string[] = Array.isArray(config.tables) ? config.tables : []
  const pickupAllowed = config.pickup_allowed !== false
  const csv = tables.join(', ')

  return (
    <div className="flex flex-col gap-4">
      <Field label="Tables" optional help="Separate with commas. Customers pick their table when they scan. Leave empty to skip the question.">
        <Input
          value={csv}
          onChange={(e) =>
            patch({
              tables: e.target.value
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean),
            })
          }
          placeholder="1, 2, 3, A1, A2"
        />
      </Field>

      <CheckboxField
        label="Allow takeaway orders from the same QR code"
        checked={pickupAllowed}
        onCheckedChange={(v) => patch({ pickup_allowed: v === true })}
      />
    </div>
  )
}
