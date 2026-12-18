'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Pencil, Trash2, CalendarRange, MoreHorizontal } from 'lucide-react'
import { priceWith, type RateOverride as PricedOverride } from '@/lib/pricing/rate-overrides'
import { formatDateRange, formatMoney } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Money } from '@/components/ui/money'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { FormGrid } from '@/components/ui/form-layout'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { EmptyState, Alert } from '@/components/ui/feedback'
import { Table, TableCard, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { SettingsGuide } from '@/components/settings/settings-guide'

interface Category { id: string; name: string; base_rate: number; rate_unit?: string | null }
interface RateOverride {
  id: string
  name: string
  category_id: string | null
  rate_type: 'fixed' | 'percent_add' | 'percent_off'
  value: number
  starts_on: string
  ends_on: string
  is_active: boolean
  notes: string | null
  room_categories?: { id: string; name: string } | null
}

const RATE_TYPE_LABELS: Record<string, string> = {
  fixed:       'Fixed price (GH₵)',
  percent_add: 'Markup (%)',
  percent_off: 'Discount (%)',
}

function formatRate(r: RateOverride) {
  if (r.rate_type === 'fixed')       return formatMoney(Math.round(r.value * 100))
  if (r.rate_type === 'percent_add') return `+${r.value}%`
  if (r.rate_type === 'percent_off') return `−${r.value}%`
  return `${r.value}`
}

function rateKind(r: RateOverride) {
  if (r.rate_type === 'fixed') return 'Fixed price'
  if (r.rate_type === 'percent_add') return 'Markup'
  return 'Discount'
}

interface FormState {
  name: string
  category_id: string
  rate_type: string
  value: string
  starts_on: string
  ends_on: string
  notes: string
}

const EMPTY_FORM: FormState = {
  name: '', category_id: '', rate_type: 'fixed',
  value: '', starts_on: '', ends_on: '', notes: '',
}

export function RateManagementClient({
  initialRates,
  categories,
}: {
  initialRates: RateOverride[]
  categories: Category[]
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const [rates]                 = useState(initialRates)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing]   = useState<RateOverride | null>(null)
  const [form, setForm]         = useState<FormState>(EMPTY_FORM)
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setError(null)
    setShowForm(true)
  }

  function openEdit(r: RateOverride) {
    setEditing(r)
    setForm({
      name:        r.name,
      category_id: r.category_id ?? '',
      rate_type:   r.rate_type,
      value:       String(r.value),
      starts_on:   r.starts_on,
      ends_on:     r.ends_on,
      notes:       r.notes ?? '',
    })
    setError(null)
    setShowForm(true)
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      const payload = {
        name:        form.name,
        category_id: form.category_id || null,
        rate_type:   form.rate_type,
        value:       parseFloat(form.value),
        starts_on:   form.starts_on,
        ends_on:     form.ends_on,
        notes:       form.notes || null,
      }
      let res: Response
      if (editing) {
        res = await fetch(`/api/rates/${editing.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
      } else {
        res = await fetch('/api/rates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
      }
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to save')
      setShowForm(false)
      toast.success(editing ? 'Rate updated' : 'Rate created')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(r: RateOverride) {
    const res = await fetch(`/api/rates/${r.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !r.is_active }),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      toast.error('Couldn’t change the rate', data.error)
    }
    router.refresh()
  }

  async function deleteRate(id: string) {
    if (!(await confirm({ title: 'Delete this rate?', description: 'Guests go back to the base price for these dates. This can’t be undone.', confirmLabel: 'Delete rate', tone: 'danger' }))) return
    setDeletingId(id)
    await fetch(`/api/rates/${id}`, { method: 'DELETE' })
    setDeletingId(null)
    router.refresh()
  }

  const today = new Date().toISOString().slice(0, 10)

  // What the rate being edited does to each room type it covers, so the
  // owner sees the guest's price before saving.
  const previewValue = parseFloat(form.value)
  const preview = Number.isFinite(previewValue) && previewValue >= 0
    ? categories
        .filter((c) => !form.category_id || c.id === form.category_id)
        .slice(0, 4)
        .map((c) => {
          const o: PricedOverride = {
            id: 'preview', name: form.name, category_id: form.category_id || null,
            rate_type: form.rate_type as PricedOverride['rate_type'], value: previewValue,
            starts_on: form.starts_on, ends_on: form.ends_on, created_at: '',
          }
          return { name: c.name, unit: c.rate_unit, from: c.base_rate, to: priceWith(c.base_rate, o) }
        })
    : []

  function statusOf(r: RateOverride) {
    const isPast = r.ends_on < today
    if (isPast) return <Badge tone="neutral">Ended</Badge>
    if (!r.is_active) return <Badge tone="neutral">Off</Badge>
    if (r.starts_on > today) return <Badge tone="info" dot>Upcoming</Badge>
    return <Badge tone="success" dot>Live now</Badge>
  }

  function actions(r: RateOverride) {
    return (
      <div className="flex items-center justify-end gap-1">
        <Switch
          checked={r.is_active}
          onCheckedChange={() => toggleActive(r)}
          aria-label={r.is_active ? `Turn off ${r.name}` : `Turn on ${r.name}`}
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton label={`Actions for ${r.name}`} icon={<MoreHorizontal />} size="sm" loading={deletingId === r.id} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem icon={<Pencil />} onSelect={() => openEdit(r)}>Edit</DropdownMenuItem>
            <DropdownMenuItem icon={<Trash2 />} tone="danger" onSelect={() => deleteRate(r.id)}>Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Seasonal rates"
        description="Seasonal prices and discounts. Guests see them on Beddilo, your booking page and your booking widget."
        actions={<Button leadingIcon={<Plus />} onClick={openCreate}>New rate</Button>}
        className="mb-0"
      />

      {categories.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle as="h2">Base prices</CardTitle>
            <CardDescription>What each room type costs when no seasonal rate applies.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
              {categories.map((c) => (
                <li key={c.id} className="flex items-baseline justify-between gap-4 border-b border-border-muted py-2.5 text-sm last:border-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-0">
                  <span className="min-w-0 truncate text-text-primary">{c.name}</span>
                  <span className="shrink-0 text-text-secondary">
                    <Money value={c.base_rate} className="font-medium text-text-primary" />
                    {c.rate_unit ? <span className="text-text-secondary"> / {c.rate_unit}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {rates.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarRange />}
            title="No seasonal rates yet"
            description="Add a price for busy dates or a discount for quiet weeks. It replaces the base price only for the dates you choose."
            action={<Button leadingIcon={<Plus />} onClick={openCreate}>New rate</Button>}
          />
        </Card>
      ) : (
        <TableCard>
          <div className="hidden md:block">
            <Table caption="Seasonal rates">
              <THead>
                <TR>
                  <TH>Rate</TH>
                  <TH>Dates</TH>
                  <TH align="right">Price change</TH>
                  <TH>Status</TH>
                  <TH align="right"><span className="sr-only">Actions</span></TH>
                </TR>
              </THead>
              <TBody>
                {rates.map((r) => {
                  const cat = Array.isArray(r.room_categories) ? r.room_categories[0] : r.room_categories
                  return (
                    <TR key={r.id}>
                      <TD>
                        <p className="font-medium text-text-primary">{r.name}</p>
                        <p className="mt-0.5 max-w-[18rem] truncate text-[13px] text-text-secondary">
                          {cat?.name ?? 'All room types'}{r.notes ? ` · ${r.notes}` : ''}
                        </p>
                      </TD>
                      <TD muted className="whitespace-nowrap">{formatDateRange(r.starts_on, r.ends_on)}</TD>
                      <TD align="right">
                        <span className="num font-medium text-text-primary">{formatRate(r)}</span>
                        <p className="text-[13px] text-text-secondary">{rateKind(r)}</p>
                      </TD>
                      <TD>{statusOf(r)}</TD>
                      <TD actions>{actions(r)}</TD>
                    </TR>
                  )
                })}
              </TBody>
            </Table>
          </div>
          <ul className="divide-y divide-border-muted md:hidden">
            {rates.map((r) => {
              const cat = Array.isArray(r.room_categories) ? r.room_categories[0] : r.room_categories
              return (
                <li key={r.id} className="flex items-start gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[15px] font-medium text-text-primary">{r.name}</p>
                    </div>
                    <p className="mt-0.5 text-[13px] text-text-secondary">
                      {cat?.name ?? 'All room types'} · {formatDateRange(r.starts_on, r.ends_on)}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="num text-sm font-medium text-text-primary">{formatRate(r)}</span>
                      {statusOf(r)}
                    </div>
                  </div>
                  {actions(r)}
                </li>
              )
            })}
          </ul>
        </TableCard>
      )}

      <SettingsGuide title="How seasonal rates work">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>A discount shows guests the usual price crossed out, with the rate&apos;s name and end date.</li>
          <li>Nightly rooms are priced night by night. Weekly, monthly and semester rooms take the price on the check-in date.</li>
          <li>When two rates cover the same day, the one for a specific room type wins; otherwise the newest one. They don&apos;t add up.</li>
          <li>Bookings staff create in the dashboard keep the price and discount staff enter.</li>
        </ul>
      </SettingsGuide>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent
          size="lg"
          title={editing ? 'Edit rate' : 'New rate'}
          description="Applies to bookings made online for the dates you choose."
        >
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => { e.preventDefault(); save() }}
          >
            <Field label="Name" help="Guests see this next to a discount.">
              <Input
                value={form.name}
                maxLength={80}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Christmas offer"
              />
            </Field>

            <FormGrid>
              <Field label="Room type" help="Leave as all room types to cover every room.">
                <NativeSelect
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                >
                  <option value="">All room types</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Rate type">
                <NativeSelect
                  value={form.rate_type}
                  onChange={(e) => setForm({ ...form, rate_type: e.target.value })}
                >
                  {Object.entries(RATE_TYPE_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label={form.rate_type === 'fixed' ? 'Price (GH₵)' : 'Percentage'}>
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={form.value}
                  onChange={(e) => setForm({ ...form, value: e.target.value })}
                  placeholder={form.rate_type === 'fixed' ? '0.00' : '10'}
                  className="text-right tabular-nums"
                />
              </Field>
              <div className="hidden sm:block" />
              <Field label="Starts">
                <DatePicker
                  min={today}
                  value={form.starts_on}
                  onValueChange={(v) => setForm({ ...form, starts_on: v })}
                />
              </Field>
              <Field label="Ends">
                <DatePicker
                  min={form.starts_on || today}
                  value={form.ends_on}
                  onValueChange={(v) => setForm({ ...form, ends_on: v })}
                />
              </Field>
            </FormGrid>

            <Field label="Notes" optional help="Only staff see this.">
              <Input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </Field>

            {preview.length > 0 && (
              <div className="rounded-md border border-border bg-surface-raised px-4 py-3">
                <p className="mb-2 text-[13px] font-medium text-text-primary">What guests will pay</p>
                <ul className="flex flex-col gap-1.5 text-sm">
                  {preview.map((p) => (
                    <li key={p.name} className="flex items-baseline justify-between gap-4">
                      <span className="min-w-0 truncate text-text-secondary">{p.name}</span>
                      <span className="shrink-0">
                        {p.to !== p.from && (
                          <s className="mr-2 text-text-tertiary"><Money value={p.from} /></s>
                        )}
                        <Money value={p.to} className="font-medium text-text-primary" />
                        {p.unit ? <span className="text-text-secondary"> / {p.unit}</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {error && <Alert tone="danger">{error}</Alert>}

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>{editing ? 'Save changes' : 'Create rate'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
