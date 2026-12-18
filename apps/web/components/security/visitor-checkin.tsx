'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { UserPlus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'

const EMPTY = {
  visitor_name:  '',
  visitor_phone: '',
  visitor_id:    '',
  purpose:       'visit_occupant',
  host_name:     '',
  room_number:   '',
  vehicle_plate: '',
  notes:         '',
}

export function VisitorCheckIn() {
  const router = useRouter()
  const [open, setOpen]     = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState<string | null>(null)
  const [form, setForm]     = useState(EMPTY)

  const set = (k: keyof typeof EMPTY, v: string) => setForm(f => ({ ...f, [k]: v }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/security/visitors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, visitor_phone: form.visitor_phone || null, visitor_id: form.visitor_id || null }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Check the details and try again.')
      setOpen(false)
      toast.success('Visitor checked in', form.visitor_name)
      setForm(EMPTY)
      setSaving(false)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t check the visitor in. Try again.')
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setError(null) }}>
      <Button leadingIcon={<UserPlus />} onClick={() => setOpen(true)}>
        Check in visitor
      </Button>
      <DialogContent title="Check in a visitor" description="Log who is coming in and who they are visiting.">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="Visitor name" required>
            <Input value={form.visitor_name} onChange={e => set('visitor_name', e.target.value)} required placeholder="Full name" autoFocus />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Phone" optional>
              <Input type="tel" inputMode="tel" value={form.visitor_phone} onChange={e => set('visitor_phone', e.target.value)} placeholder="024 000 0000" />
            </Field>
            <Field label="ID number" optional>
              <Input value={form.visitor_id} onChange={e => set('visitor_id', e.target.value)} placeholder="Ghana Card" />
            </Field>
          </div>
          <Field label="Purpose" required>
            <NativeSelect value={form.purpose} onChange={e => set('purpose', e.target.value)}>
              <option value="visit_occupant">Visiting a resident</option>
              <option value="delivery">Delivery</option>
              <option value="maintenance">Maintenance</option>
              <option value="official">Official</option>
              <option value="other">Other</option>
            </NativeSelect>
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Visiting" optional>
              <Input value={form.host_name} onChange={e => set('host_name', e.target.value)} placeholder="Resident’s name" />
            </Field>
            <Field label="Room" optional>
              <Input value={form.room_number} onChange={e => set('room_number', e.target.value)} placeholder="e.g. 12A" />
            </Field>
          </div>
          <Field label="Vehicle plate" optional>
            <Input value={form.vehicle_plate} onChange={e => set('vehicle_plate', e.target.value.toUpperCase())} placeholder="GR-1234-22" />
          </Field>

          {error && <Alert tone="danger">{error}</Alert>}

          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Check in</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
