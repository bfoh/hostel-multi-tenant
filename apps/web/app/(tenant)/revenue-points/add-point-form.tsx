'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'

const TYPES = [
  { value: 'gym',        label: 'Gym' },
  { value: 'sports',     label: 'Sports centre or court' },
  { value: 'cafeteria',  label: 'Cafeteria' },
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'mini_mart',  label: 'Mini-mart or tuck shop' },
  { value: 'laundry',    label: 'Laundry' },
  { value: 'printing',   label: 'Printing and photocopying' },
  { value: 'parking',    label: 'Parking' },
  { value: 'other',      label: 'Other' },
]

export function AddRevenuePointForm() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [type, setType] = useState('cafeteria')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)

    try {
      const res = await fetch('/api/revenue-points', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, type, description: description || undefined }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? 'Couldn’t add the revenue point.')
      setOpen(false)
      setName('')
      setDescription('')
      router.refresh()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setError(null) }}>
      <Button leadingIcon={<Plus />} onClick={() => setOpen(true)}>
        Add revenue point
      </Button>
      <DialogContent title="Add a revenue point" description="Anywhere you take money besides rooms: a gym, café, shop or laundry.">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Hostel gym" autoFocus />
            </Field>
            <Field label="Type">
              <NativeSelect value={type} onChange={(e) => setType(e.target.value)}>
                {TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <Field label="Description" optional>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Ground floor, open 6 am to 9 pm" />
          </Field>

          {error && <Alert tone="danger">{error}</Alert>}

          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy} disabled={!name}>Add revenue point</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
