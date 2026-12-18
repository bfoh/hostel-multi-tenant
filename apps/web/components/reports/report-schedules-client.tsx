'use client'

import { useState } from 'react'
import { CalendarClock, Mail, Plus, Trash2, X } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { FormGrid } from '@/components/ui/form-layout'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { toast } from '@/components/ui/toaster'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

interface Schedule {
  id: string
  name: string
  report_type: string
  frequency: string
  day_of_week?: number | null
  day_of_month?: number | null
  recipients: string[]
  is_active: boolean
  last_sent_at?: string | null
  next_run_at?: string | null
}

const REPORT_TYPES = [
  { value: 'bookings',    label: 'Bookings' },
  { value: 'occupants',   label: 'Occupants' },
  { value: 'payments',    label: 'Payments' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'expenses',    label: 'Expenses' },
]

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function freqLabel(s: Schedule) {
  if (s.frequency === 'daily') return 'Daily at 06:00'
  if (s.frequency === 'weekly') return `Weekly on ${DAYS[s.day_of_week ?? 1]}s`
  if (s.frequency === 'monthly') return `Monthly on day ${s.day_of_month ?? 1}`
  return s.frequency
}

export function ReportSchedulesClient({
  initialSchedules,
  breadcrumbs,
}: {
  initialSchedules: Schedule[]
  breadcrumbs?: { label: string; href?: string }[]
}) {
  const [schedules, setSchedules] = useState(initialSchedules)
  const [saving, setSaving]       = useState<string | null>(null)
  const [error, setError]         = useState<string | null>(null)
  const [showNew, setShowNew]     = useState(false)

  // Form state
  const [name, setName]         = useState('')
  const [reportType, setReportType] = useState('bookings')
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'monthly'>('weekly')
  const [dayOfWeek, setDayOfWeek] = useState(1)
  const [dayOfMonth, setDayOfMonth] = useState(1)
  const [recipientInput, setRecipientInput] = useState('')
  const [recipients, setRecipients] = useState<string[]>([])
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  function addRecipient() {
    const email = recipientInput.trim()
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setCreateError('Invalid email address'); return }
    if (recipients.includes(email)) return
    if (recipients.length >= 10) { setCreateError('Maximum 10 recipients'); return }
    setRecipients((prev) => [...prev, email])
    setRecipientInput('')
    setCreateError(null)
  }

  async function create() {
    if (!name.trim()) { setCreateError('Name is required'); return }
    if (recipients.length === 0) { setCreateError('At least one recipient required'); return }
    setCreating(true); setCreateError(null)
    try {
      const body: Record<string, unknown> = { name: name.trim(), report_type: reportType, frequency, recipients }
      if (frequency === 'weekly') body.day_of_week = dayOfWeek
      if (frequency === 'monthly') body.day_of_month = dayOfMonth
      const res = await fetch('/api/report-schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setSchedules((prev) => [data, ...prev])
      setShowNew(false)
      setName(''); setRecipients([]); setRecipientInput(''); setFrequency('weekly')
      toast.success('Schedule saved')
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setCreating(false)
    }
  }

  async function toggle(s: Schedule) {
    setSaving(s.id)
    try {
      const res = await fetch(`/api/report-schedules/${s.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !s.is_active }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setSchedules((prev) => prev.map((x) => x.id === s.id ? data : x))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(null)
    }
  }

  async function remove(id: string) {
    setSaving(id)
    try {
      await fetch(`/api/report-schedules/${id}`, { method: 'DELETE' })
      setSchedules((prev) => prev.filter((x) => x.id !== id))
      toast.success('Schedule deleted')
    } finally {
      setSaving(null)
    }
  }

  const newButton = (
    <Button leadingIcon={<Plus />} onClick={() => setShowNew(true)}>
      New schedule
    </Button>
  )

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        className="mb-2"
        breadcrumbs={breadcrumbs}
        title="Scheduled reports"
        description="Have a report emailed to your team as a CSV file every day, week or month. Reports go out at 6:00 in the morning, Ghana time, and guest reports leave out ID numbers."
        actions={newButton}
      />
      {/* Header spans the page so its action sits at the right edge; the list keeps form width. */}
      <div className="flex max-w-form flex-col gap-4">

      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent title="New report schedule" description="A CSV of this report is emailed to everyone on the list.">
          <div className="flex flex-col gap-4">
            <Field label="Schedule name">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Weekly bookings summary" />
            </Field>
            <FormGrid>
              <Field label="Report">
                <NativeSelect value={reportType} onChange={(e) => setReportType(e.target.value)}>
                  {REPORT_TYPES.map((rt) => <option key={rt.value} value={rt.value}>{rt.label}</option>)}
                </NativeSelect>
              </Field>
              <Field label="How often">
                <NativeSelect value={frequency} onChange={(e) => setFrequency(e.target.value as 'daily' | 'weekly' | 'monthly')}>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </NativeSelect>
              </Field>
              {frequency === 'weekly' && (
                <Field label="Day of the week">
                  <NativeSelect value={dayOfWeek} onChange={(e) => setDayOfWeek(Number(e.target.value))}>
                    {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
                  </NativeSelect>
                </Field>
              )}
              {frequency === 'monthly' && (
                <Field label="Day of the month" help="1 to 28">
                  <Input type="number" min={1} max={28} value={dayOfMonth} onChange={(e) => setDayOfMonth(Number(e.target.value))} />
                </Field>
              )}
            </FormGrid>

            <Field label="Recipients" help="Up to 10 email addresses. Press Enter to add.">
              <div className="flex gap-2">
                <Input
                  type="email"
                  value={recipientInput}
                  onChange={(e) => setRecipientInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addRecipient() } }}
                  placeholder="name@example.com"
                />
                <Button variant="secondary" onClick={addRecipient}>Add</Button>
              </div>
            </Field>
            {recipients.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label="Recipients added">
                {recipients.map((r) => (
                  <li key={r} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-surface-raised pl-2.5 pr-1 text-[13px] text-text-primary">
                    <Mail className="size-3.5 text-text-tertiary" aria-hidden="true" />
                    {r}
                    <button
                      type="button"
                      onClick={() => setRecipients((prev) => prev.filter((x) => x !== r))}
                      aria-label={`Remove ${r}`}
                      className="flex size-5 items-center justify-center rounded-full text-text-tertiary hover:bg-surface-sunken hover:text-danger"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {createError && <Alert tone="danger">{createError}</Alert>}
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button onClick={create} loading={creating}>Save schedule</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {error && <Alert tone="danger">{error}</Alert>}

      {schedules.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarClock />}
            title="No scheduled reports yet"
            description="Have bookings, payments or expenses emailed to you as a CSV file every day, week or month."
            action={newButton}
          />
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-border-muted">
            {schedules.map((s) => (
              <li key={s.id} className="flex items-start gap-4 px-4 py-4 sm:px-5">
                <div className={cn('min-w-0 flex-1', !s.is_active && 'opacity-70')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-text-primary">{s.name}</p>
                    <Badge>{REPORT_TYPES.find((t) => t.value === s.report_type)?.label ?? s.report_type}</Badge>
                    {!s.is_active && <Badge tone="neutral" dot>Paused</Badge>}
                  </div>
                  <p className="mt-1 text-[13px] text-text-secondary">{freqLabel(s)}</p>
                  <p className="mt-1 break-all text-[13px] text-text-tertiary">{s.recipients.join(', ')}</p>
                  {(s.last_sent_at || (s.next_run_at && s.is_active)) && (
                    <p className="mt-1 flex flex-wrap gap-x-4 text-xs text-text-tertiary">
                      {s.last_sent_at && <span>Last sent {formatDate(s.last_sent_at)}</span>}
                      {s.next_run_at && s.is_active && <span>Next {formatDate(s.next_run_at)}</span>}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Switch
                    checked={s.is_active}
                    disabled={saving === s.id}
                    onCheckedChange={() => toggle(s)}
                    aria-label={s.is_active ? `Pause ${s.name}` : `Resume ${s.name}`}
                  />
                  <IconButton
                    label={`Delete ${s.name}`}
                    icon={<Trash2 />}
                    variant="danger-ghost"
                    size="sm"
                    disabled={saving === s.id}
                    onClick={() => remove(s.id)}
                    className="ml-2"
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      </div>
    </div>
  )
}
