'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { NativeSelect, Textarea } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { FormGrid } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'

interface StaffOption {
  id: string
  first_name: string
  last_name: string
}

const LEAVE_TYPES = [
  { value: 'annual',    label: 'Annual leave' },
  { value: 'sick',      label: 'Sick leave' },
  { value: 'maternity', label: 'Maternity leave' },
  { value: 'paternity', label: 'Paternity leave' },
  { value: 'emergency', label: 'Emergency leave' },
  { value: 'unpaid',    label: 'Unpaid leave' },
]

export function LeaveActions({ staff }: { staff: StaffOption[] }) {
  const router = useRouter()
  const [open, setOpen]   = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState<string | null>(null)

  const [form, setForm] = useState({
    staff_id:   '',
    leave_type: 'annual',
    start_date: '',
    end_date:   '',
    reason:     '',
  })

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(JSON.stringify(data.error))
      setOpen(false)
      setForm({ staff_id: '', leave_type: 'annual', start_date: '', end_date: '', reason: '' })
      toast.success('Leave request added')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Button leadingIcon={<Plus />} onClick={() => { setOpen(true); setError(null) }}>
        Add leave
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Add a leave request" description="It starts as pending until you approve it.">
          <form onSubmit={submit} className="flex flex-col gap-4">
            <Field label="Staff member" required>
              <NativeSelect value={form.staff_id} onChange={e => set('staff_id', e.target.value)} required>
                <option value="">Choose a person</option>
                {staff.map(s => (
                  <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Type of leave" required>
              <NativeSelect value={form.leave_type} onChange={e => set('leave_type', e.target.value)} required>
                {LEAVE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </NativeSelect>
            </Field>
            <FormGrid>
              <Field label="First day" required>
                <DatePicker name="start_date" value={form.start_date} onValueChange={v => set('start_date', v)} required />
              </Field>
              <Field label="Last day" required>
                <DatePicker name="end_date" value={form.end_date} onValueChange={v => set('end_date', v)} min={form.start_date || undefined} required />
              </Field>
            </FormGrid>
            <Field label="Reason">
              <Textarea value={form.reason} onChange={e => set('reason', e.target.value)} rows={3} />
            </Field>
            {error && <Alert tone="danger">{error}</Alert>}
            <DialogFooter>
              <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Add request</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
