'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { FormGrid } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'

export function RunPayrollButton() {
  const router  = useRouter()
  const [open, setOpen]     = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState<string | null>(null)

  // Default to current month
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const lastDay = new Date(y, now.getMonth() + 1, 0).getDate()

  const [form, setForm] = useState({
    period_start: `${y}-${m}-01`,
    period_end:   `${y}-${m}-${lastDay}`,
    notes:        '',
  })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/payroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.error))
      setOpen(false)
      toast.success('Payroll worked out', 'Check the figures, then approve it.')
      router.push(`/staff/payroll/${data.id}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run payroll')
      setSaving(false)
    }
  }

  return (
    <>
      <Button leadingIcon={<Play />} onClick={() => { setOpen(true); setError(null) }}>
        Run payroll
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title="Run payroll"
          description="Works out pay for every active staff member from their basic salary, with Ghana PAYE and SSNIT. Nothing is paid until you approve it."
        >
          <form onSubmit={submit} className="flex flex-col gap-4">
            <FormGrid>
              <Field label="From" required>
                <DatePicker value={form.period_start} onValueChange={v => setForm(f => ({ ...f, period_start: v }))} required />
              </Field>
              <Field label="To" required>
                <DatePicker value={form.period_end} onValueChange={v => setForm(f => ({ ...f, period_end: v }))} min={form.period_start || undefined} required />
              </Field>
            </FormGrid>
            <Field label="Note" help="Shown on the payroll list, for example the month name.">
              <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </Field>
            {error && <Alert tone="danger">{error}</Alert>}
            <DialogFooter>
              <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Work out payroll</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
