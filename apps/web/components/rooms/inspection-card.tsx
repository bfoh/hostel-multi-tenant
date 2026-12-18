'use client'

import { useState } from 'react'
import { ChevronDown, ClipboardCheck, Plus, Trash2 } from 'lucide-react'

import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/format'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, IconButton } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

interface InspectionItem { item: string; condition: string; notes?: string }
interface Inspection {
  id: string; type: string; overall_condition: string | null
  items: InspectionItem[]; notes: string | null; inspected_at: string | null; status: string
}

type Tone = 'success' | 'info' | 'warning' | 'danger' | 'neutral'
const CONDITION: Record<string, { label: string; tone: Tone }> = {
  good:    { label: 'Good',    tone: 'success' },
  fair:    { label: 'Fair',    tone: 'warning' },
  damaged: { label: 'Damaged', tone: 'danger' },
  missing: { label: 'Missing', tone: 'neutral' },
}
const OVERALL: Record<string, { label: string; tone: Tone }> = {
  excellent: { label: 'Excellent', tone: 'success' },
  good:      { label: 'Good',      tone: 'success' },
  fair:      { label: 'Fair',      tone: 'warning' },
  poor:      { label: 'Poor',      tone: 'danger' },
}
const TYPE_LABEL: Record<string, string> = {
  check_in: 'Check-in inspection',
  check_out: 'Check-out inspection',
  routine: 'Routine inspection',
  maintenance: 'Maintenance inspection',
}

const DEFAULT_ITEMS = [
  'Bed frame', 'Mattress', 'Wardrobe', 'Study desk', 'Chair',
  'Window/louvres', 'Door lock', 'Ceiling fan', 'Lighting', 'Floor condition',
]

/** Inspections for one room: history list plus a "New inspection" dialog. */
export function InspectionCard({ roomId, initialInspections }: { roomId: string; initialInspections: Inspection[] }) {
  const confirm = useConfirm()
  const [inspections, setInspections] = useState(initialInspections)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [type, setType] = useState<string>('check_in')
  const [overall, setOverall] = useState<string>('good')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<InspectionItem[]>(
    DEFAULT_ITEMS.map((item) => ({ item, condition: 'good', notes: '' }))
  )
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function updateItem(i: number, field: keyof InspectionItem, val: string) {
    setItems((prev) => prev.map((it, idx) => idx === i ? { ...it, [field]: val } : it))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setError(null)
    try {
      const res = await fetch(`/api/rooms/${roomId}/inspections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, overall_condition: overall, items, notes: notes || undefined }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setInspections((prev) => [data, ...prev])
      setShowForm(false)
      setNotes('')
      setItems(DEFAULT_ITEMS.map((item) => ({ item, condition: 'good', notes: '' })))
      toast.success('Inspection saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  async function remove(id: string) {
    const ok = await confirm({ title: 'Delete this inspection?', description: 'The checklist and notes are removed for good.', confirmLabel: 'Delete', tone: 'danger' })
    if (!ok) return
    setDeletingId(id)
    await fetch(`/api/inspections/${id}`, { method: 'DELETE' })
    setInspections((prev) => prev.filter((i) => i.id !== id))
    setDeletingId(null)
    toast.success('Inspection deleted')
  }

  const newButton = (
    <Button variant="secondary" size="sm" leadingIcon={<Plus />} onClick={() => setShowForm(true)}>
      New inspection
    </Button>
  )

  return (
    <Card>
      <CardHeader actions={inspections.length > 0 ? newButton : undefined}>
        <CardTitle>Inspections</CardTitle>
        {inspections.length > 0 && (
          <CardDescription>
            {inspections.length} recorded{inspections[0]?.inspected_at ? ` · last on ${formatDate(inspections[0].inspected_at)}` : ''}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent flush={inspections.length > 0} className={inspections.length ? 'pb-1' : undefined}>
        {inspections.length === 0 ? (
          <EmptyState
            size="sm"
            icon={<ClipboardCheck />}
            title="No inspections yet"
            description="Record the room’s condition at check-in, check-out or on a routine walk-round."
            action={newButton}
          />
        ) : (
          <ul role="list" className="divide-y divide-border-muted border-t border-border-muted">
            {inspections.map((insp) => {
              const list = (insp.items ?? []) as InspectionItem[]
              const issues = list.filter((it) => it.condition !== 'good')
              const isOpen = expanded === insp.id
              const overallDef = insp.overall_condition ? OVERALL[insp.overall_condition] : null
              return (
                <li key={insp.id}>
                  <div className="flex items-center gap-2 pr-2 sm:pr-3">
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : insp.id)}
                      aria-expanded={isOpen}
                      className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left transition-colors duration-fast hover:bg-surface-raised sm:px-5"
                    >
                      <ChevronDown className={cn('size-4 shrink-0 text-text-tertiary transition-transform duration-fast', isOpen && 'rotate-180')} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-text-primary">
                          {TYPE_LABEL[insp.type] ?? `${insp.type.replace(/_/g, ' ')} inspection`}
                        </span>
                        <span className="mt-0.5 block truncate text-[13px] text-text-tertiary">
                          {insp.inspected_at ? formatDate(insp.inspected_at) : 'Draft'}
                          {' · '}
                          {issues.length === 0 ? 'No issues' : `${issues.length} ${issues.length === 1 ? 'issue' : 'issues'}`}
                        </span>
                      </span>
                      {overallDef && <Badge tone={overallDef.tone} dot>{overallDef.label}</Badge>}
                    </button>
                    <IconButton
                      size="sm"
                      label="Delete inspection"
                      icon={<Trash2 />}
                      loading={deletingId === insp.id}
                      onClick={() => remove(insp.id)}
                    />
                  </div>
                  {isOpen && (
                    <div className="space-y-3 bg-surface-raised/60 px-4 pb-4 pt-1 sm:px-5 sm:pl-12">
                      {list.length > 0 && (
                        <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                          {[...issues, ...list.filter((it) => it.condition === 'good')].map((it, i) => {
                            const c = CONDITION[it.condition] ?? { label: it.condition, tone: 'neutral' as Tone }
                            return (
                              <div key={`${it.item}-${i}`} className="flex items-start justify-between gap-3 border-b border-border-muted py-2 text-sm">
                                <dt className="min-w-0">
                                  <span className="text-text-primary">{it.item}</span>
                                  {it.notes && <span className="block text-[13px] text-text-tertiary">{it.notes}</span>}
                                </dt>
                                <dd className="shrink-0"><Badge tone={c.tone}>{c.label}</Badge></dd>
                              </div>
                            )
                          })}
                        </dl>
                      )}
                      {insp.notes && <p className="text-sm text-text-secondary">{insp.notes}</p>}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>

      <Dialog open={showForm} onOpenChange={(o) => { setShowForm(o); if (!o) setError(null) }}>
        <DialogContent size="lg" title="New inspection" description="Check each item and note anything that needs fixing.">
          <form id="inspection-form" onSubmit={submit} className="flex flex-col gap-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Type">
                <NativeSelect value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="check_in">Check-in</option>
                  <option value="check_out">Check-out</option>
                  <option value="routine">Routine</option>
                  <option value="maintenance">Maintenance</option>
                </NativeSelect>
              </Field>
              <Field label="Overall condition">
                <NativeSelect value={overall} onChange={(e) => setOverall(e.target.value)}>
                  <option value="excellent">Excellent</option>
                  <option value="good">Good</option>
                  <option value="fair">Fair</option>
                  <option value="poor">Poor</option>
                </NativeSelect>
              </Field>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium text-text-primary">Checklist</legend>
              <div className="divide-y divide-border-muted rounded-lg border border-border">
                {items.map((it, i) => (
                  <div key={it.item} className="grid grid-cols-[minmax(0,1fr)_8.5rem] items-center gap-2 px-3 py-2 sm:grid-cols-[10rem_8.5rem_minmax(0,1fr)]">
                    <span className="truncate text-sm text-text-primary">{it.item}</span>
                    <NativeSelect
                      size="sm"
                      aria-label={`${it.item} condition`}
                      value={it.condition}
                      onChange={(e) => updateItem(i, 'condition', e.target.value)}
                    >
                      <option value="good">Good</option>
                      <option value="fair">Fair</option>
                      <option value="damaged">Damaged</option>
                      <option value="missing">Missing</option>
                    </NativeSelect>
                    <Input
                      size="sm"
                      aria-label={`${it.item} notes`}
                      value={it.notes}
                      onChange={(e) => updateItem(i, 'notes', e.target.value)}
                      placeholder="Note (optional)"
                      className="col-span-2 sm:col-span-1"
                    />
                  </div>
                ))}
              </div>
            </fieldset>

            <Field label="General notes" optional>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="e.g. Louvre blade ordered, fan to be serviced" />
            </Field>

            {error && <Alert tone="danger" title="Couldn’t save the inspection">{error}</Alert>}
          </form>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit" form="inspection-form" loading={saving}>Save inspection</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
