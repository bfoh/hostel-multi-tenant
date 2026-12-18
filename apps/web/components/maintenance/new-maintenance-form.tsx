'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Combobox } from '@/components/ui/combobox'
import { MoneyInput } from '@/components/ui/money-input'
import { RadioGroup, RadioCard } from '@/components/ui/radio'
import { FormFooter, FormGrid, FormSection } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/alert'
import { toast } from '@/components/ui/toaster'

const CATEGORIES = [
  { value: 'plumbing',     label: 'Plumbing' },
  { value: 'electrical',   label: 'Electrical' },
  { value: 'hvac',         label: 'Air conditioning and ventilation' },
  { value: 'structural',   label: 'Structural' },
  { value: 'furniture',    label: 'Furniture' },
  { value: 'appliance',    label: 'Appliance' },
  { value: 'cleaning',     label: 'Cleaning' },
  { value: 'pest_control', label: 'Pest control' },
  { value: 'security',     label: 'Security' },
  { value: 'other',        label: 'Other' },
]

const PRIORITIES = [
  { value: 'low',    label: 'Low',    description: 'When there’s time' },
  { value: 'medium', label: 'Medium', description: 'This week' },
  { value: 'high',   label: 'High',   description: 'Within a day' },
  { value: 'urgent', label: 'Urgent', description: 'Now: safety or no water' },
]

const NO_ROOM = '__none'

interface Room { id: string; room_number: string; block?: string | null }
interface Contractor { id: string; name: string; phone?: string | null }

export function NewMaintenanceForm({
  rooms,
  contractors,
}: {
  rooms: Room[]
  contractors: Contractor[]
}) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState<string | null>(null)

  const [form, setForm] = useState({
    title:          '',
    description:    '',
    category:       'other',
    priority:       'medium',
    room_id:        '',
    contractor_id:  '',
    estimated_cost: '',
    notes:          '',
  })

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/maintenance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          room_id:        form.room_id || null,
          contractor_id:  form.contractor_id || null,
          estimated_cost: form.estimated_cost ? Math.round(parseFloat(form.estimated_cost) * 100) : null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(JSON.stringify(data.error))
      toast.success('Work order created')
      router.push('/maintenance')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
      setSaving(false)
    }
  }

  const roomOptions = [
    { value: NO_ROOM, label: 'No specific room', description: 'Common area, compound or whole building' },
    ...rooms.map(r => ({
      value: r.id,
      label: `Room ${r.room_number}`,
      description: r.block && !r.room_number.startsWith(r.block) ? `Block ${r.block}` : undefined,
    })),
  ]

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <FormSection title="The issue" description="What’s wrong, in a few words the contractor will understand.">
        <Field label="Title" required>
          <Input value={form.title} onChange={e => set('title', e.target.value)} required placeholder="e.g. Leaking tap in Room A-103" maxLength={200} />
        </Field>
        <Field label="Description" optional>
          <Textarea value={form.description} onChange={e => set('description', e.target.value)} rows={3} autoGrow placeholder="When it started, what you’ve tried, anything the contractor should know" />
        </Field>
        <FormGrid>
          <Field label="Category" required>
            <NativeSelect value={form.category} onChange={e => set('category', e.target.value)}>
              {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </NativeSelect>
          </Field>
        </FormGrid>
        <RadioGroup
          name="priority"
          legend="Priority"
          required
          layout="cards"
          columns={4}
          value={form.priority}
          onValueChange={v => set('priority', v)}
        >
          {PRIORITIES.map(p => <RadioCard key={p.value} value={p.value} label={p.label} description={p.description} />)}
        </RadioGroup>
      </FormSection>

      <FormSection title="Where and who">
        <FormGrid>
          <Field label="Room" optional>
            <Combobox
              options={roomOptions}
              value={form.room_id || NO_ROOM}
              onValueChange={v => set('room_id', v === NO_ROOM ? '' : v)}
              placeholder="No specific room"
              searchPlaceholder="Search rooms"
              emptyText="No room with that number"
            />
          </Field>
          <Field label="Contractor" optional help={contractors.length === 0 ? 'Add contractors to assign work.' : undefined}>
            <NativeSelect value={form.contractor_id} onChange={e => set('contractor_id', e.target.value)}>
              <option value="">Unassigned</option>
              {contractors.map(c => (
                <option key={c.id} value={c.id}>{c.name}{c.phone ? `, ${c.phone}` : ''}</option>
              ))}
            </NativeSelect>
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection title="Cost and notes">
        <FormGrid>
          <Field label="Estimated cost" optional help="Your best guess. Record the real cost when it’s done.">
            <MoneyInput value={form.estimated_cost} onChange={e => set('estimated_cost', e.target.value)} />
          </Field>
        </FormGrid>
        <Field label="Internal notes" optional help="Staff only. The resident doesn’t see these.">
          <Textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} autoGrow placeholder="Access arrangements, parts to buy" />
        </Field>
      </FormSection>

      {error && <Alert tone="danger" title="Couldn’t create the work order">{error}</Alert>}

      <FormFooter>
        <Button type="button" variant="secondary" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" loading={saving}>Create work order</Button>
      </FormFooter>
    </form>
  )
}
