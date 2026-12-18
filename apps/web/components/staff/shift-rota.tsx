'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDate, formatDateRange } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { FormGrid } from '@/components/ui/form-layout'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { ListGroup } from '@/components/ui/list-row'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { StaffNav } from './staff-nav'

interface StaffMember {
  id: string
  first_name: string
  last_name: string
  department: string | null
  position?: string | null
}

interface Shift {
  id: string
  staff_id: string
  shift_date: string
  shift_start: string
  shift_end: string
  department: string | null
  status: string
  notes: string | null
  staff_profiles?: StaffMember | null
}

const DEPT_DOT: Record<string, string> = {
  front_desk:   'bg-brand',
  housekeeping: 'bg-success-solid',
  security:     'bg-danger-solid',
  maintenance:  'bg-warning-solid',
  kitchen:      'bg-neutral-solid',
}

const DEPARTMENTS = [
  { value: 'front_desk',   label: 'Front desk' },
  { value: 'housekeeping', label: 'Housekeeping' },
  { value: 'security',     label: 'Security' },
  { value: 'maintenance',  label: 'Maintenance' },
  { value: 'kitchen',      label: 'Kitchen' },
]

function deptLabel(v: string | null) {
  if (!v) return null
  return DEPARTMENTS.find(d => d.value === v)?.label ?? v.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase())
}

/** "Sun 20": short enough for seven columns side by side. */
function shortDay(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
}

function getWeekDays(monday: string): string[] {
  const days = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday)
    d.setDate(d.getDate() + i)
    days.push(d.toISOString().slice(0, 10))
  }
  return days
}

function prevMonday(monday: string) {
  const d = new Date(monday)
  d.setDate(d.getDate() - 7)
  return d.toISOString().slice(0, 10)
}

function nextMonday(monday: string) {
  const d = new Date(monday)
  d.setDate(d.getDate() + 7)
  return d.toISOString().slice(0, 10)
}


export function ShiftRota({
  weekStart,
  shifts,
  staff,
}: {
  weekStart: string
  shifts: Shift[]
  staff: StaffMember[]
}) {
  const router = useRouter()
  const days   = getWeekDays(weekStart)
  const today  = new Date().toISOString().slice(0, 10)


  const confirm = useConfirm()
  const [addingCell, setAddingCell] = useState<{ staffId: string; date: string } | null>(null)
  const [form, setForm] = useState({ shift_start: '08:00', shift_end: '16:00', department: 'front_desk', notes: '' })
  const [saving, setSaving]     = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError]       = useState<string | null>(null)

  // Group shifts: staffId → date → shifts[]
  const shiftMap = new Map<string, Map<string, Shift[]>>()
  for (const s of shifts) {
    if (!shiftMap.has(s.staff_id)) shiftMap.set(s.staff_id, new Map())
    const dayMap = shiftMap.get(s.staff_id)!
    if (!dayMap.has(s.shift_date)) dayMap.set(s.shift_date, [])
    dayMap.get(s.shift_date)!.push(s)
  }
  const staffName = (id: string) => {
    const m = staff.find(x => x.id === id)
    return m ? `${m.first_name} ${m.last_name}` : 'Staff member'
  }

  function openAdd(staffId: string, date: string) {
    setAddingCell({ staffId, date })
    setError(null)
  }

  async function addShift() {
    if (!addingCell) return
    if (!addingCell.staffId) { setError('Choose who is working.'); return }
    if (!addingCell.date) { setError('Choose a date.'); return }
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/staff/shifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staff_id:    addingCell.staffId,
          shift_date:  addingCell.date,
          shift_start: form.shift_start,
          shift_end:   form.shift_end,
          department:  form.department,
          notes:       form.notes || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      toast.success('Shift added', `${staffName(addingCell.staffId)} · ${formatDate(addingCell.date, 'weekday')} · ${form.shift_start}–${form.shift_end}`)
      setAddingCell(null)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  async function deleteShift(sh: Shift) {
    const ok = await confirm({
      title: 'Remove this shift?',
      description: `${staffName(sh.staff_id)} · ${formatDate(sh.shift_date, 'weekday')} · ${sh.shift_start.slice(0, 5)}–${sh.shift_end.slice(0, 5)}`,
      confirmLabel: 'Remove shift',
      tone: 'danger',
    })
    if (!ok) return
    setDeletingId(sh.id)
    await fetch(`/api/staff/shifts/${sh.id}`, { method: 'DELETE' })
    setDeletingId(null)
    router.refresh()
  }

  const isThisWeek = days.includes(today)

  function ShiftChip({ sh, showName }: { sh: Shift; showName?: boolean }) {
    return (
      <div className="group/chip relative flex items-start gap-1.5 rounded-md border border-border bg-surface px-2 py-1.5 text-xs">
        <span aria-hidden="true" className={cn('mt-1 size-1.5 shrink-0 rounded-full', DEPT_DOT[sh.department ?? ''] ?? 'bg-neutral-solid')} />
        <span className="min-w-0 flex-1">
          {showName && <span className="block truncate text-sm font-medium text-text-primary">{staffName(sh.staff_id)}</span>}
          <span className="num block font-medium text-text-primary">{sh.shift_start.slice(0, 5)}–{sh.shift_end.slice(0, 5)}</span>
          {sh.department && <span className="block truncate text-text-tertiary">{deptLabel(sh.department)}</span>}
        </span>
        <IconButton
          label={`Remove ${staffName(sh.staff_id)}’s shift on ${formatDate(sh.shift_date, 'weekday')}`}
          icon={<Trash2 />}
          size="xs"
          variant="ghost"
          loading={deletingId === sh.id}
          onClick={() => deleteShift(sh)}
          className={cn(!showName && 'md:absolute md:right-0.5 md:top-0.5 md:bg-surface md:opacity-0 md:group-hover/chip:opacity-100 md:focus-visible:opacity-100')}
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Shifts"
        description={`Week of ${formatDateRange(days[0], days[6])}`}
        actions={
          <>
            <div className="flex items-center gap-1">
              <Button asChild variant="secondary" size="icon-md">
                <Link href={`/staff/shifts?week=${prevMonday(weekStart)}`} aria-label="Previous week"><ChevronLeft /></Link>
              </Button>
              <Button asChild variant="secondary" leadingIcon={<CalendarDays />} aria-current={isThisWeek ? 'date' : undefined}>
                <Link href="/staff/shifts">This week</Link>
              </Button>
              <Button asChild variant="secondary" size="icon-md">
                <Link href={`/staff/shifts?week=${nextMonday(weekStart)}`} aria-label="Next week"><ChevronRight /></Link>
              </Button>
            </div>
            {staff.length > 0 && (
              <Button leadingIcon={<Plus />} onClick={() => openAdd(staff[0]?.id ?? '', isThisWeek ? today : days[0])}>Add shift</Button>
            )}
          </>
        }
        toolbar={<StaffNav />}
      />

      {staff.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<CalendarDays />}
            title="No active staff"
            description="Add your team first, then plan who works when."
            action={<Button asChild><Link href="/staff/new">Add staff</Link></Button>}
          />
        </div>
      ) : (
        <>
          {/* Desktop: week grid */}
          <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface md:block">
            <table className="w-full min-w-[46rem] table-fixed border-collapse text-sm">
              <caption className="sr-only">Shifts for the week of {formatDate(days[0])}</caption>
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="sticky left-0 z-10 w-36 bg-surface-raised px-3 py-2 text-left text-xs font-medium text-text-secondary">Staff</th>
                  {days.map((d) => (
                    <th
                      key={d}
                      scope="col"
                      aria-current={d === today ? 'date' : undefined}
                      className={cn('bg-surface-raised px-2 py-2 text-left text-xs font-medium', d === today ? 'text-brand-text' : 'text-text-secondary')}
                    >
                      <span className="whitespace-nowrap">{shortDay(d)}</span>
                      {d === today && <span className="block font-normal">Today</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {staff.map((member) => {
                  const dayMap: Map<string, Shift[]> = shiftMap.get(member.id) ?? new Map()
                  const name = `${member.first_name} ${member.last_name}`
                  return (
                    <tr key={member.id} className="border-b border-border-muted last:border-0">
                      <th scope="row" className="sticky left-0 z-10 bg-surface px-3 py-2 text-left align-top font-normal">
                        <span className="block truncate text-sm font-medium text-text-primary">{name}</span>
                        {member.department && <span className="block truncate text-xs text-text-tertiary">{deptLabel(member.department)}</span>}
                      </th>
                      {days.map((date) => {
                        const cellShifts = dayMap.get(date) ?? []
                        return (
                          <td key={date} className={cn('group/cell px-1.5 py-1.5 align-top', date === today && 'bg-brand-subtle/40')}>
                            <div className="flex min-h-12 flex-col gap-1">
                              {cellShifts.map((sh) => <ShiftChip key={sh.id} sh={sh} />)}
                              <button
                                type="button"
                                onClick={() => openAdd(member.id, date)}
                                aria-label={`Add a shift for ${name} on ${formatDate(date, 'weekday')}`}
                                className={cn(
                                  'flex min-h-8 flex-1 items-center justify-center rounded-md text-text-tertiary transition-opacity duration-fast hover:bg-surface-sunken hover:text-text-primary',
                                  'opacity-0 focus-visible:opacity-100 group-hover/cell:opacity-100',
                                )}
                              >
                                <Plus className="size-4" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Phone: one list per day */}
          <div className="flex flex-col gap-5 md:hidden">
            {days.map((date) => {
              const dayShifts = shifts.filter(sh => sh.shift_date === date)
              return (
                <ListGroup
                  key={date}
                  title={`${formatDate(date, 'weekday')}${date === today ? ' · today' : ''}`}
                  action={
                    <button type="button" onClick={() => openAdd(staff[0]?.id ?? '', date)} className="inline-flex min-h-11 items-center gap-1 font-medium text-brand-text">
                      <Plus className="size-4" aria-hidden="true" /> Add
                    </button>
                  }
                >
                  {dayShifts.length === 0 ? (
                    <li className="px-4 py-3 text-sm text-text-tertiary">No one scheduled</li>
                  ) : (
                    dayShifts.map(sh => (
                      <li key={sh.id} className="p-2"><ShiftChip sh={sh} showName /></li>
                    ))
                  )}
                </ListGroup>
              )
            })}
          </div>

          <ul aria-label="Departments" className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <li className="text-xs font-medium text-text-secondary">Departments:</li>
            {DEPARTMENTS.map((d) => (
              <li key={d.value} className="flex items-center gap-1.5 text-xs text-text-secondary">
                <span aria-hidden="true" className={cn('size-2 rounded-full', DEPT_DOT[d.value])} />
                {d.label}
              </li>
            ))}
          </ul>
        </>
      )}

      <Dialog open={!!addingCell} onOpenChange={(o) => { if (!o) setAddingCell(null) }}>
        <DialogContent size="sm" title="Add a shift">
          {addingCell && (
            <div className="flex flex-col gap-4">
              <Field label="Staff member" required>
                <NativeSelect value={addingCell.staffId} onChange={e => setAddingCell({ ...addingCell, staffId: e.target.value })} required>
                  {staff.map(m => <option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Date" required>
                <DatePicker value={addingCell.date} onValueChange={v => setAddingCell({ ...addingCell, date: v })} />
              </Field>
              <FormGrid>
                <Field label="Starts" required>
                  <Input type="time" value={form.shift_start} onChange={e => setForm({ ...form, shift_start: e.target.value })} required />
                </Field>
                <Field label="Ends" required>
                  <Input type="time" value={form.shift_end} onChange={e => setForm({ ...form, shift_end: e.target.value })} required />
                </Field>
              </FormGrid>
              <Field label="Department">
                <NativeSelect value={form.department} onChange={e => setForm({ ...form, department: e.target.value })}>
                  {DEPARTMENTS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
                </NativeSelect>
              </Field>
              {error && <Alert tone="danger">{error}</Alert>}
              <DialogFooter>
                <Button variant="secondary" onClick={() => setAddingCell(null)}>Cancel</Button>
                <Button onClick={addShift} loading={saving}>Add shift</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
