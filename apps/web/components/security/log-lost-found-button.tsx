'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Package } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'
import { toISODate } from '@/lib/format'

const blank = () => ({
  type:           'found',
  item_name:      '',
  description:    '',
  location_found: '',
  found_date:     toISODate(new Date()),
  owner_name:     '',
  owner_phone:    '',
  room_number:    '',
})

export function LogLostFoundButton() {
  const router = useRouter()
  const [open, setOpen]     = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState<string | null>(null)
  const [form, setForm]     = useState(blank)

  const set = (k: keyof ReturnType<typeof blank>, v: string) => setForm(f => ({ ...f, [k]: v }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/security/lost-found', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          location_found: form.location_found || null,
          owner_name:     form.owner_name || null,
          owner_phone:    form.owner_phone || null,
          room_number:    form.room_number || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Check the details and try again.')
      setOpen(false)
      toast.success(form.type === 'found' ? 'Found item logged' : 'Lost item logged', form.item_name)
      setForm(blank())
      setSaving(false)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t log the item. Try again.')
      setSaving(false)
    }
  }

  const found = form.type === 'found'

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setError(null) }}>
      <Button leadingIcon={<Package />} onClick={() => setOpen(true)}>
        Log item
      </Button>
      <DialogContent title="Log a lost or found item">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <SegmentedControl
            aria-label="Item type"
            value={form.type}
            onValueChange={(v) => set('type', v)}
            options={[{ value: 'found', label: 'Found an item' }, { value: 'lost', label: 'Someone lost an item' }]}
          />
          <Field label="Item" required>
            <Input value={form.item_name} onChange={e => set('item_name', e.target.value)} required placeholder="e.g. Black phone in a blue case" autoFocus />
          </Field>
          <Field label="Description" optional>
            <Textarea value={form.description} onChange={e => set('description', e.target.value)} rows={2} placeholder="Marks, brand, colour — anything that identifies it" />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={found ? 'Where it was found' : 'Last seen'} optional>
              <Input value={form.location_found} onChange={e => set('location_found', e.target.value)} placeholder="e.g. Block B corridor" />
            </Field>
            <Field label="Date">
              <DatePicker value={form.found_date} onValueChange={v => set('found_date', v)} />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Owner name" optional>
              <Input value={form.owner_name} onChange={e => set('owner_name', e.target.value)} placeholder="If known" />
            </Field>
            <Field label="Owner phone" optional>
              <Input type="tel" inputMode="tel" value={form.owner_phone} onChange={e => set('owner_phone', e.target.value)} placeholder="If known" />
            </Field>
          </div>
          <Field label="Room" optional>
            <Input value={form.room_number} onChange={e => set('room_number', e.target.value)} placeholder="e.g. 12A" />
          </Field>

          {error && <Alert tone="danger">{error}</Alert>}

          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Log item</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
