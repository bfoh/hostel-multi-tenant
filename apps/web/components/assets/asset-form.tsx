'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { MoneyInput } from '@/components/ui/money-input'
import { FormSection, FormGrid, FormFooter } from '@/components/ui/form-layout'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'

interface Room { id: string; room_number: string; block: string | null }

interface Props {
  rooms: Room[]
  initial?: {
    id?: string
    name?: string
    category?: string
    description?: string | null
    brand?: string | null
    model?: string | null
    serial_number?: string | null
    room_id?: string | null
    location_note?: string | null
    purchase_date?: string | null
    purchase_price_ghs?: string
    supplier?: string | null
    warranty_expiry?: string | null
    condition?: string
    status?: string
    notes?: string | null
  }
}

const CATEGORIES = ['general', 'furniture', 'appliance', 'electronics', 'fixture', 'vehicle', 'other']
const CONDITIONS  = ['excellent', 'good', 'fair', 'poor']
const STATUSES    = ['active', 'maintenance', 'disposed', 'lost']

const NAME_REQUIRED = 'Give the asset a name.'
const label = (v: string) => v.charAt(0).toUpperCase() + v.slice(1)
const STATUS_LABEL: Record<string, string> = { active: 'In use', maintenance: 'In repair', disposed: 'Disposed', lost: 'Lost' }

export function AssetForm({ rooms, initial }: Props) {
  const router = useRouter()
  const isEdit = !!initial?.id

  const [name,           setName]           = useState(initial?.name           ?? '')
  const [category,       setCategory]       = useState(initial?.category       ?? 'general')
  const [description,    setDescription]    = useState(initial?.description    ?? '')
  const [brand,          setBrand]          = useState(initial?.brand          ?? '')
  const [model,          setModel]          = useState(initial?.model          ?? '')
  const [serialNumber,   setSerialNumber]   = useState(initial?.serial_number  ?? '')
  const [roomId,         setRoomId]         = useState(initial?.room_id        ?? '')
  const [locationNote,   setLocationNote]   = useState(initial?.location_note  ?? '')
  const [purchaseDate,   setPurchaseDate]   = useState(initial?.purchase_date  ?? '')
  const [purchasePriceGhs, setPurchasePriceGhs] = useState(initial?.purchase_price_ghs ?? '')
  const [supplier,       setSupplier]       = useState(initial?.supplier       ?? '')
  const [warrantyExpiry, setWarrantyExpiry] = useState(initial?.warranty_expiry ?? '')
  const [condition,      setCondition]      = useState(initial?.condition      ?? 'good')
  const [status,         setStatus]         = useState(initial?.status         ?? 'active')
  const [notes,          setNotes]          = useState(initial?.notes          ?? '')

  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState('')

  async function save() {
    if (!name.trim()) { setError(NAME_REQUIRED); return }
    setSaving(true)
    setError('')
    try {
      const payload = {
        name:           name.trim(),
        category,
        description:    description.trim() || null,
        brand:          brand.trim() || null,
        model:          model.trim() || null,
        serial_number:  serialNumber.trim() || null,
        room_id:        roomId || null,
        location_note:  locationNote.trim() || null,
        purchase_date:  purchaseDate || null,
        purchase_price: purchasePriceGhs ? Math.round(parseFloat(purchasePriceGhs) * 100) : null,
        supplier:       supplier.trim() || null,
        warranty_expiry:warrantyExpiry || null,
        condition,
        status,
        notes:          notes.trim() || null,
      }

      const url    = isEdit ? `/api/assets/${initial!.id}` : '/api/assets'
      const method = isEdit ? 'PATCH' : 'POST'

      const res  = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Failed to save')

      toast.success(isEdit ? 'Asset saved' : 'Asset added', name.trim())
      router.push('/assets')
      router.refresh()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); save() }}
      className="flex flex-col gap-6"
      noValidate
    >
      {error && error !== NAME_REQUIRED && <Alert tone="danger">{error}</Alert>}

      <FormSection title="What it is">
        <Field label="Name" required error={error === NAME_REQUIRED && !name.trim() ? error : undefined}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Dining table" maxLength={120} required />
        </Field>
        <FormGrid>
          <Field label="Category">
            <NativeSelect value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{label(c)}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Condition">
            <NativeSelect value={condition} onChange={(e) => setCondition(e.target.value)}>
              {CONDITIONS.map((c) => <option key={c} value={c}>{label(c)}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Brand">
            <Input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Samsung" maxLength={80} />
          </Field>
          <Field label="Model">
            <Input value={model} onChange={(e) => setModel(e.target.value)} placeholder="WW70T4540TE" maxLength={80} />
          </Field>
        </FormGrid>
        <Field label="Serial number">
          <Input value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} maxLength={80} className="ref-number" />
        </Field>
        <Field label="Description">
          <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
        </Field>
      </FormSection>

      <FormSection title="Where it is" description="Pick a room, or describe the spot if it lives somewhere shared.">
        <Field label="Room">
          <NativeSelect value={roomId} onChange={(e) => setRoomId(e.target.value)}>
            <option value="">Not in a room</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                Room {r.room_number}{r.block ? ` (${r.block})` : ''}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Spot">
          <Input value={locationNote} onChange={(e) => setLocationNote(e.target.value)} placeholder="Common room, by the window" maxLength={200} />
        </Field>
      </FormSection>

      <FormSection title="Purchase" description="Helps you track what your property is worth and when warranties run out.">
        <FormGrid>
          <Field label="Bought on">
            <DatePicker value={purchaseDate} onValueChange={setPurchaseDate} clearable />
          </Field>
          <Field label="Price paid">
            <MoneyInput value={purchasePriceGhs} onChange={(e) => setPurchasePriceGhs(e.target.value)} />
          </Field>
          <Field label="Supplier">
            <Input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Melcom" maxLength={100} />
          </Field>
          <Field label="Warranty ends">
            <DatePicker value={warrantyExpiry} onValueChange={setWarrantyExpiry} clearable />
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection title={isEdit ? 'Status and notes' : 'Notes'}>
        {isEdit && (
          <Field label="Status">
            <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s] ?? label(s)}</option>)}
            </NativeSelect>
          </Field>
        )}
        <Field label="Notes">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
        </Field>
      </FormSection>

      <FormFooter sticky>
        <Button asChild variant="ghost"><Link href={isEdit ? `/assets/${initial!.id}` : '/assets'}>Cancel</Link></Button>
        <Button type="submit" loading={saving}>{isEdit ? 'Save changes' : 'Add asset'}</Button>
      </FormFooter>
    </form>
  )
}
