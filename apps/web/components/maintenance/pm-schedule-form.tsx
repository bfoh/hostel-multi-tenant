'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarClock } from 'lucide-react'

import { FREQUENCY_LABELS, scheduleNextDue, timingChanged, type PmFrequency } from '@/lib/data/pm-schedules-shared'
import { everyPhrase, intervalUnit } from '@/components/maintenance/pm-period'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { MoneyInput } from '@/components/ui/money-input'
import { FormFooter, FormGrid, FormSection } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/alert'
import { toast } from '@/components/ui/toaster'
import { formatDate } from '@/lib/format'

interface Room       { id: string; room_number: string; block: string | null }
interface Contractor { id: string; name: string }

interface Props {
  rooms:       Room[]
  contractors: Contractor[]
  initial?: {
    id?:                    string
    title?:                 string
    description?:           string | null
    category?:              string
    room_id?:               string | null
    location_note?:         string | null
    frequency?:             PmFrequency
    interval_value?:        number
    start_date?:            string
    next_due_date?:         string
    last_run_date?:         string | null
    default_priority?:      string
    default_contractor_id?: string | null
    estimated_cost_ghs?:    number | null
    status?:                string
    notes?:                 string | null
  }
}

const CATEGORIES: [string, string][] = [
  ['plumbing', 'Plumbing'], ['electrical', 'Electrical'], ['hvac', 'Air conditioning and ventilation'], ['structural', 'Structural'],
  ['furniture', 'Furniture'], ['appliance', 'Appliance'], ['cleaning', 'Cleaning'], ['pest_control', 'Pest control'],
  ['security', 'Security'], ['other', 'Other'],
]
const PRIORITIES: [string, string][] = [['low', 'Low'], ['medium', 'Normal'], ['high', 'High'], ['urgent', 'Urgent']]
const FREQUENCIES: PmFrequency[] = ['daily','weekly','fortnightly','monthly','quarterly','biannual','annual']

export function PmScheduleForm({ rooms, contractors, initial }: Props) {
  const router  = useRouter()
  const isEdit  = !!initial?.id
  const today   = new Date().toISOString().slice(0, 10)

  const [title,               setTitle]               = useState(initial?.title               ?? '')
  const [description,         setDescription]         = useState(initial?.description         ?? '')
  const [category,            setCategory]            = useState(initial?.category            ?? 'other')
  const [roomId,              setRoomId]              = useState(initial?.room_id             ?? '')
  const [locationNote,        setLocationNote]        = useState(initial?.location_note       ?? '')
  const [frequency,           setFrequency]           = useState<PmFrequency>(initial?.frequency ?? 'monthly')
  const [intervalValue,       setIntervalValue]       = useState(initial?.interval_value      ?? 1)
  const [startDate,           setStartDate]           = useState(initial?.start_date          ?? today)
  const [defaultPriority,     setDefaultPriority]     = useState(initial?.default_priority    ?? 'medium')
  const [defaultContractorId, setDefaultContractorId] = useState(initial?.default_contractor_id ?? '')
  const [estimatedCostGhs,    setEstimatedCostGhs]    = useState(initial?.estimated_cost_ghs?.toString() ?? '')
  const [status,              setStatus]              = useState(initial?.status              ?? 'active')
  const [notes,               setNotes]               = useState(initial?.notes               ?? '')

  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState('')

  // Same rule as the server: a new schedule's first work order is on Starts;
  // editing the timing moves the next date, other edits keep the saved one.
  const timingEdited = isEdit && !!initial?.next_due_date && !!initial.frequency && initial.interval_value != null && !!initial.start_date
    ? timingChanged(
        { frequency: initial.frequency, interval_value: initial.interval_value, start_date: initial.start_date },
        { frequency, interval_value: intervalValue, start_date: startDate },
      )
    : true
  const previewNext = isEdit && initial?.next_due_date && !timingEdited
    ? initial.next_due_date
    : scheduleNextDue({ start_date: startDate || today, frequency, interval_value: intervalValue, last_run_date: initial?.last_run_date ?? null })
  const every = everyPhrase(frequency, intervalValue)

  async function save() {
    if (!title.trim()) { setError('Title is required.'); return }
    if (!startDate)    { setError('Start date is required.'); return }
    setSaving(true); setError('')
    try {
      const payload = {
        title:                 title.trim(),
        description:           description.trim() || null,
        category,
        room_id:               roomId || null,
        location_note:         locationNote.trim() || null,
        frequency,
        interval_value:        intervalValue,
        start_date:            startDate,
        default_priority:      defaultPriority,
        default_contractor_id: defaultContractorId || null,
        estimated_cost_ghs:    estimatedCostGhs ? parseFloat(estimatedCostGhs) : null,
        status,
        notes:                 notes.trim() || null,
      }

      const url    = isEdit ? `/api/pm-schedules/${initial!.id}` : '/api/pm-schedules'
      const method = isEdit ? 'PATCH' : 'POST'
      const res    = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const data   = await res.json()
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Failed to save')

      toast.success(isEdit ? 'Schedule saved' : 'Schedule created')
      router.push('/maintenance/schedules')
      router.refresh()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const titleError = error === 'Title is required.' ? error : undefined
  const startError = error === 'Start date is required.' ? error : undefined
  const otherError = error && !titleError && !startError ? error : ''

  return (
    <form className="flex flex-col gap-6" onSubmit={(e) => { e.preventDefault(); save() }} noValidate>
      <FormSection title="What needs doing">
        <Field label="Title" required error={titleError}>
          <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Service the water pump" maxLength={150} />
        </Field>
        <FormGrid>
          <Field label="Category">
            <NativeSelect value={category} onChange={e => setCategory(e.target.value)}>
              {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Priority of each work order">
            <NativeSelect value={defaultPriority} onChange={e => setDefaultPriority(e.target.value)}>
              {PRIORITIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </NativeSelect>
          </Field>
        </FormGrid>
        <Field label="Checklist or instructions" optional>
          <Textarea rows={2} autoGrow value={description} onChange={e => setDescription(e.target.value)} placeholder="What the person doing it should check or replace" maxLength={500} />
        </Field>
      </FormSection>

      <FormSection title="How often" description="A work order is created on each due date.">
        <FormGrid>
          <Field label="Repeats">
            <NativeSelect value={frequency} onChange={e => setFrequency(e.target.value as PmFrequency)}>
              {FREQUENCIES.map(f => <option key={f} value={f}>{FREQUENCY_LABELS[f]}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Every" help={intervalValue > 1 || frequency === 'fortnightly' || frequency === 'quarterly' || frequency === 'biannual' ? `${intervalValue} × ${intervalUnit(frequency, 1)}, so ${every}` : every.charAt(0).toUpperCase() + every.slice(1)}>
            <Input type="number" inputMode="numeric" min={1} max={52} value={intervalValue}
              onChange={e => setIntervalValue(Math.max(1, parseInt(e.target.value) || 1))} />
          </Field>
          <Field label="Starts" required error={startError}>
            <DatePicker value={startDate} onValueChange={setStartDate} />
          </Field>
        </FormGrid>
        {startDate && (
          <div className="flex items-start gap-2.5 rounded-md bg-surface-sunken px-3 py-2.5 text-sm text-text-secondary">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-text-tertiary" aria-hidden="true" />
            <p>
              {isEdit && initial?.next_due_date ? 'Next work order on ' : 'First work order on '}
              <span className="font-medium text-text-primary">{formatDate(previewNext)}</span>,
              then {every}.
            </p>
          </div>
        )}
      </FormSection>

      <FormSection title="Where">
        <FormGrid>
          <Field label="Room" optional>
            <NativeSelect value={roomId} onChange={e => setRoomId(e.target.value)}>
              <option value="">Not a specific room</option>
              {rooms.map(r => (
                <option key={r.id} value={r.id}>Room {r.room_number}{r.block && !r.room_number.startsWith(r.block) ? `, Block ${r.block}` : ''}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Location note" optional>
            <Input value={locationNote} onChange={e => setLocationNote(e.target.value)} placeholder="e.g. Rooftop, generator room" maxLength={200} />
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection title="Who and cost">
        <FormGrid>
          <Field label="Contractor" optional>
            <NativeSelect value={defaultContractorId} onChange={e => setDefaultContractorId(e.target.value)}>
              <option value="">Unassigned</option>
              {contractors.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Estimated cost each time" optional>
            <MoneyInput value={estimatedCostGhs} onChange={e => setEstimatedCostGhs(e.target.value)} />
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection title={isEdit ? 'Status and notes' : 'Notes'}>
        {isEdit && (
          <FormGrid>
            <Field label="Status" help={status === 'paused' ? 'No work orders are created while paused.' : undefined}>
              <NativeSelect value={status} onChange={e => setStatus(e.target.value)}>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="archived">Archived</option>
              </NativeSelect>
            </Field>
          </FormGrid>
        )}
        <Field label="Notes" optional>
          <Textarea rows={2} autoGrow value={notes} onChange={e => setNotes(e.target.value)} placeholder="Anything else to remember" maxLength={500} />
        </Field>
      </FormSection>

      {otherError && <Alert tone="danger" title="Couldn’t save the schedule">{otherError}</Alert>}

      <FormFooter>
        <Button type="button" variant="secondary" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" loading={saving}>{isEdit ? 'Save changes' : 'Create schedule'}</Button>
      </FormFooter>
    </form>
  )
}
