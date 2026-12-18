'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { NativeSelect, Textarea } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { MoneyInput } from '@/components/ui/money-input'
import { Alert } from '@/components/ui/alert'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

interface Contractor { id: string; name: string; phone: string | null }

interface Props {
  requestId:         string
  currentStatus:     string
  currentPriority:   string
  currentContractorId: string | null
  currentActualCost: number | null
  currentNotes:      string | null
  currentScheduled:  string | null
  contractors:       Contractor[]
}

const STATUS_OPTIONS = [
  { value: 'open',        label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'on_hold',     label: 'On hold' },
  { value: 'completed',   label: 'Completed' },
  { value: 'cancelled',   label: 'Cancelled' },
]

const PRIORITY_OPTIONS = [
  { value: 'low',    label: 'Low' },
  { value: 'medium', label: 'Normal' },
  { value: 'high',   label: 'High' },
  { value: 'urgent', label: 'Urgent' },
]

/** The work order's editable properties. Same fields and the same PATCH as before. */
export function MaintenanceEditPanel({
  requestId,
  currentStatus,
  currentPriority,
  currentContractorId,
  currentActualCost,
  currentNotes,
  currentScheduled,
  contractors,
}: Props) {
  const router = useRouter()
  const confirm = useConfirm()
  const [saving,   setSaving]   = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error,    setError]    = useState<string | null>(null)

  const [status,        setStatus]        = useState(currentStatus)
  const [priority,      setPriority]      = useState(currentPriority)
  const [contractorId,  setContractorId]  = useState(currentContractorId ?? '')
  const [actualCost,    setActualCost]    = useState(
    currentActualCost != null ? String(currentActualCost / 100) : ''
  )
  const [notes,         setNotes]         = useState(currentNotes ?? '')
  const [scheduledDate, setScheduledDate] = useState(
    currentScheduled ? currentScheduled.slice(0, 10) : ''
  )

  const dirty =
    status !== currentStatus ||
    priority !== currentPriority ||
    contractorId !== (currentContractorId ?? '') ||
    actualCost !== (currentActualCost != null ? String(currentActualCost / 100) : '') ||
    notes !== (currentNotes ?? '') ||
    scheduledDate !== (currentScheduled ? currentScheduled.slice(0, 10) : '')

  async function save() {
    setSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/maintenance/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          priority,
          contractor_id:  contractorId || null,
          actual_cost:    actualCost ? Math.round(parseFloat(actualCost) * 100) : null,
          notes:          notes || null,
          scheduled_date: scheduledDate || null,
        }),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.error ?? 'Save failed')
      }
      toast.success('Work order saved')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  async function destroy() {
    const ok = await confirm({
      title: 'Delete this work order?',
      description: 'Its messages and history go with it. This can’t be undone.',
      confirmLabel: 'Delete work order',
      tone: 'danger',
    })
    if (!ok) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/maintenance/${requestId}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Delete failed')
      toast.success('Work order deleted')
      router.push('/maintenance')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed')
      setDeleting(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => { e.preventDefault(); save() }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Status">
          <NativeSelect value={status} onChange={e => setStatus(e.target.value)}>
            {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Priority">
          <NativeSelect value={priority} onChange={e => setPriority(e.target.value)}>
            {PRIORITY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </NativeSelect>
        </Field>
      </div>

      <Field label="Contractor">
        <NativeSelect value={contractorId} onChange={e => setContractorId(e.target.value)}>
          <option value="">Unassigned</option>
          {contractors.map(c => (
            <option key={c.id} value={c.id}>{c.name}{c.phone ? `, ${c.phone}` : ''}</option>
          ))}
        </NativeSelect>
      </Field>

      <Field label="Scheduled for" optional>
        <DatePicker value={scheduledDate} onValueChange={setScheduledDate} placeholder="Not scheduled" clearable />
      </Field>

      <Field label="Actual cost" optional help="What the repair cost in the end.">
        <MoneyInput value={actualCost} onChange={e => setActualCost(e.target.value)} />
      </Field>

      <Field label="Internal notes" optional help="Staff only. The resident doesn’t see these.">
        <Textarea rows={3} autoGrow value={notes} onChange={e => setNotes(e.target.value)} placeholder="Parts ordered, access arranged…" />
      </Field>

      {error && <Alert tone="danger" title="Couldn’t save">{error}</Alert>}

      <div className="flex flex-col gap-2 border-t border-border-muted pt-4">
        <Button type="submit" block loading={saving} disabled={!dirty && !saving} aria-describedby={!dirty && !saving ? 'mr-save-hint' : undefined}>
          Save changes
        </Button>
        {!dirty && !saving && (
          <p id="mr-save-hint" className="text-center text-[13px] text-text-tertiary">Change a field above to save.</p>
        )}
        <Button type="button" variant="danger-ghost" block leadingIcon={<Trash2 />} loading={deleting} onClick={destroy}>
          Delete work order
        </Button>
      </div>
    </form>
  )
}
