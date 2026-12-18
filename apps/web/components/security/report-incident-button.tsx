'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'

const EMPTY = {
  title:            '',
  description:      '',
  severity:         'medium',
  location:         '',
  involved_parties: '',
  action_taken:     '',
  police_ref:       '',
}

export function ReportIncidentButton() {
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
      const res = await fetch('/api/security/incidents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, location: form.location || null, involved_parties: form.involved_parties || null, action_taken: form.action_taken || null, police_ref: form.police_ref || null }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Check the details and try again.')
      setOpen(false)
      toast.success('Incident reported', form.title)
      setForm(EMPTY)
      setSaving(false)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t save the report. Try again.')
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setError(null) }}>
      <Button leadingIcon={<AlertTriangle />} onClick={() => setOpen(true)}>
        Report incident
      </Button>
      <DialogContent title="Report an incident" description="Record what happened while it’s fresh." size="lg">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="What happened" required>
            <Input value={form.title} onChange={e => set('title', e.target.value)} required placeholder="Short summary, e.g. Broken window in Block A" autoFocus />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Severity" required>
              <NativeSelect value={form.severity} onChange={e => set('severity', e.target.value)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </NativeSelect>
            </Field>
            <Field label="Location" optional>
              <Input value={form.location} onChange={e => set('location', e.target.value)} placeholder="e.g. Block A corridor" />
            </Field>
          </div>
          <Field label="Details" required>
            <Textarea value={form.description} onChange={e => set('description', e.target.value)} required rows={4} placeholder="Describe what happened, when, and who saw it" />
          </Field>
          <Field label="People involved" optional>
            <Input value={form.involved_parties} onChange={e => set('involved_parties', e.target.value)} placeholder="Names or room numbers" />
          </Field>
          <Field label="Action taken" optional>
            <Textarea value={form.action_taken} onChange={e => set('action_taken', e.target.value)} rows={2} placeholder="What has been done so far" />
          </Field>
          <Field label="Police reference" optional>
            <Input value={form.police_ref} onChange={e => set('police_ref', e.target.value)} placeholder="GP/ACC/123/2026" />
          </Field>

          {error && <Alert tone="danger">{error}</Alert>}

          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Submit report</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
