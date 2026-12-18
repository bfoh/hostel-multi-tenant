'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Combobox } from '@/components/ui/combobox'
import { DatePicker } from '@/components/ui/date-picker'
import { Alert } from '@/components/ui/feedback'
import { FormFooter, FormGrid, FormSection } from '@/components/ui/form-layout'
import { toast } from '@/components/ui/toaster'
import { toISODate } from '@/lib/format'

interface Occupant { id: string; first_name: string; last_name: string }
interface Room     { id: string; room_number: string; block: string | null }

interface Props {
  occupants: Occupant[]
  rooms:     Room[]
  initial?: {
    id?:             string
    description?:    string
    category?:       string
    found_date?:     string
    found_location?: string | null
    occupant_id?:    string | null
    room_id?:        string | null
    status?:         string
    claimed_by?:     string | null
    notes?:          string | null
  }
}

const CATEGORIES = ['electronics','clothing','documents','keys','money','jewellery','bag','other']
const STATUSES   = ['unclaimed','claimed','disposed','donated']
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function LfItemForm({ occupants, rooms, initial }: Props) {
  const router  = useRouter()
  const isEdit  = !!initial?.id
  const today   = toISODate(new Date())

  const [description,   setDescription]   = useState(initial?.description    ?? '')
  const [category,      setCategory]      = useState(initial?.category        ?? 'other')
  const [foundDate,     setFoundDate]     = useState(initial?.found_date      ?? today)
  const [foundLocation, setFoundLocation] = useState(initial?.found_location  ?? '')
  const [occupantId,    setOccupantId]    = useState(initial?.occupant_id     ?? '')
  const [roomId,        setRoomId]        = useState(initial?.room_id         ?? '')
  const [status,        setStatus]        = useState(initial?.status          ?? 'unclaimed')
  const [claimedBy,     setClaimedBy]     = useState(initial?.claimed_by      ?? '')
  const [notes,         setNotes]         = useState(initial?.notes           ?? '')

  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState('')

  async function save(e?: React.FormEvent) {
    e?.preventDefault()
    if (!description.trim()) { setError('Describe the item.'); return }
    if (!foundDate)           { setError('Choose the date it was found.'); return }
    setSaving(true); setError('')
    try {
      const payload: Record<string, unknown> = {
        description:    description.trim(),
        category,
        found_date:     foundDate,
        found_location: foundLocation.trim() || null,
        occupant_id:    occupantId || null,
        room_id:        roomId || null,
        notes:          notes.trim() || null,
      }
      if (isEdit) {
        payload.status     = status
        payload.claimed_by = claimedBy.trim() || null
        if (status === 'claimed' && !initial?.claimed_by) {
          payload.claimed_at = new Date().toISOString()
        }
      }

      const url    = isEdit ? `/api/lost-found/${initial!.id}` : '/api/lost-found'
      const method = isEdit ? 'PATCH' : 'POST'
      const res    = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const data   = await res.json()
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Couldn’t save the item.')

      toast.success(isEdit ? 'Changes saved' : 'Item logged')
      router.push('/lost-found')
      router.refresh()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-6" noValidate>
      {error && <Alert tone="danger">{error}</Alert>}

      <FormSection title="The item">
        <Field label="Description" required help="What it is and anything that identifies it.">
          <Textarea rows={3} value={description} onChange={e => setDescription(e.target.value)}
            placeholder="e.g. Black phone with a cracked screen, in a blue case" maxLength={500} />
        </Field>
        <FormGrid>
          <Field label="Category">
            <NativeSelect value={category} onChange={e => setCategory(e.target.value)}>
              {!CATEGORIES.includes(category) && <option value={category}>{cap(category)}</option>}
              {CATEGORIES.map(c => <option key={c} value={c}>{cap(c)}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Date found" required>
            <DatePicker value={foundDate} onValueChange={setFoundDate} />
          </Field>
        </FormGrid>
        <Field label="Where it was found" optional>
          <Input value={foundLocation} onChange={e => setFoundLocation(e.target.value)}
            placeholder="e.g. Common room, corridor 2B" maxLength={200} />
        </Field>
      </FormSection>

      <FormSection title="Owner" description="If you know or suspect whose it is.">
        <FormGrid>
          <Field label="Resident" optional>
            <Combobox
              value={occupantId}
              onValueChange={setOccupantId}
              placeholder="Not known"
              searchPlaceholder="Search residents"
              emptyText="No resident with that name"
              options={[{ value: '', label: 'Not known' }, ...occupants.map(o => ({ value: o.id, label: `${o.first_name} ${o.last_name}` }))]}
            />
          </Field>
          <Field label="Room" optional>
            <NativeSelect value={roomId} onChange={e => setRoomId(e.target.value)}>
              <option value="">No room</option>
              {rooms.map(r => <option key={r.id} value={r.id}>Room {r.room_number}{r.block ? ` · Block ${r.block}` : ''}</option>)}
            </NativeSelect>
          </Field>
        </FormGrid>
      </FormSection>

      {isEdit && (
        <FormSection title="Outcome">
          <FormGrid>
            <Field label="Status">
              <NativeSelect value={status} onChange={e => setStatus(e.target.value)}>
                {STATUSES.map(s => <option key={s} value={s}>{cap(s)}</option>)}
              </NativeSelect>
            </Field>
            {status === 'claimed' && (
              <Field label="Collected by" optional help="If it isn’t the resident above.">
                <Input value={claimedBy} onChange={e => setClaimedBy(e.target.value)}
                  placeholder="Full name" maxLength={150} />
              </Field>
            )}
          </FormGrid>
        </FormSection>
      )}

      <FormSection title="Notes">
        <Field label="Notes" hideLabel optional>
          <Textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)}
            placeholder="Where it’s stored, its condition…" maxLength={500} />
        </Field>
      </FormSection>

      <FormFooter>
        <Button variant="secondary" asChild>
          <Link href="/lost-found">Cancel</Link>
        </Button>
        <Button type="submit" loading={saving}>{isEdit ? 'Save changes' : 'Log item'}</Button>
      </FormFooter>
    </form>
  )
}
