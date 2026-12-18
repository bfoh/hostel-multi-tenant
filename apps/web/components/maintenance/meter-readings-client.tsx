'use client'

import { useState } from 'react'
import { Gauge, Plus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { MoneyInput } from '@/components/ui/money-input'
import { FormGrid } from '@/components/ui/form-layout'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { EmptyState } from '@/components/ui/empty-state'
import { Alert } from '@/components/ui/alert'
import { Money } from '@/components/ui/money'
import { TableCard, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { toast } from '@/components/ui/toaster'
import { formatDate, formatNumber } from '@/lib/format'

interface Room { id: string; room_number: string; block?: string; room_categories?: any }
interface Reading {
  id: string; room_id: string; utility_type: string; reading_date: string
  reading_value: number; previous_value: number | null; consumption: number | null
  unit: string; unit_rate: number; charge_amount: number; notes: string | null
  rooms?: any
}

const UTILITY_LABEL: Record<string, string> = { electricity: 'Electricity', water: 'Water', gas: 'Gas' }
const UNIT_DEFAULTS: Record<string, string> = {
  electricity: 'kWh', water: 'm3', gas: 'm3',
}
const unitLabel = (u: string) => (u === 'm3' ? 'm³' : u)
const roomName = (room: { room_number?: string; block?: string | null } | null | undefined) =>
  room?.room_number ? `Room ${room.room_number}${room.block && !room.room_number.startsWith(room.block) ? `, Block ${room.block}` : ''}` : 'Room —'

export function MeterReadingsClient({ rooms, initialReadings }: { rooms: Room[]; initialReadings: Reading[] }) {
  const [readings, setReadings] = useState(initialReadings)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filterUtility, setFilterUtility] = useState<string>('all')

  // Form state
  const [roomId, setRoomId]         = useState('')
  const [utility, setUtility]       = useState<string>('electricity')
  const [date, setDate]             = useState(new Date().toISOString().slice(0, 10))
  const [value, setValue]           = useState('')
  const [unitRate, setUnitRate]     = useState('0')
  const [notes, setNotes]           = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!roomId) { setError('Select a room'); return }
    setSaving(true); setError(null)
    try {
      const res = await fetch(`/api/rooms/${roomId}/meters`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          utility_type:  utility,
          reading_date:  date,
          reading_value: parseFloat(value),
          unit:          UNIT_DEFAULTS[utility],
          unit_rate:     Math.round(parseFloat(unitRate) * 100),
          notes:         notes || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setReadings((prev) => [{ ...data, rooms: rooms.find((r) => r.id === roomId) }, ...prev])
      setShowForm(false)
      setValue(''); setNotes('')
      toast.success('Reading saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  const filtered = filterUtility === 'all' ? readings : readings.filter((r) => r.utility_type === filterUtility)
  const count = (u: string) => readings.filter((r) => r.utility_type === u).length

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl
          aria-label="Filter by utility"
          value={filterUtility}
          onValueChange={setFilterUtility}
          options={[
            { value: 'all', label: 'All' },
            { value: 'electricity', label: 'Electricity', count: count('electricity') },
            { value: 'water', label: 'Water', count: count('water') },
            { value: 'gas', label: 'Gas', count: count('gas') },
          ]}
        />
        <Button leadingIcon={<Plus />} onClick={() => { setError(null); setShowForm(true) }}>
          Log reading
        </Button>
      </div>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent title="Log a meter reading" description="We work out usage from the room’s last reading.">
          <form id="meter-form" onSubmit={submit} className="flex flex-col gap-4">
            <FormGrid>
              <Field label="Room" required error={error === 'Select a room' ? error : undefined}>
                <NativeSelect value={roomId} onChange={(e) => setRoomId(e.target.value)} required placeholder="Select a room">
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>{roomName(r)}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Utility">
                <NativeSelect value={utility} onChange={(e) => setUtility(e.target.value)}>
                  <option value="electricity">Electricity</option>
                  <option value="water">Water</option>
                  <option value="gas">Gas</option>
                </NativeSelect>
              </Field>
              <Field label="Date read" required>
                <DatePicker value={date} onValueChange={setDate} required />
              </Field>
              <Field label={`Meter reading (${unitLabel(UNIT_DEFAULTS[utility])})`} required>
                <Input type="number" inputMode="decimal" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} required placeholder="0.00" className="num" />
              </Field>
              <Field label="Price per unit" help="Used to work out the charge. Leave at 0 for no charge.">
                <MoneyInput value={unitRate} onChange={(e) => setUnitRate(e.target.value)} />
              </Field>
              <Field label="Notes" optional>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Meter replaced" />
              </Field>
            </FormGrid>
            {error && error !== 'Select a room' && <Alert tone="danger" title="Couldn’t save the reading">{error}</Alert>}
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save reading</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          {readings.length === 0 ? (
            <EmptyState
              icon={<Gauge />}
              title="No readings yet"
              description="Log electricity, water and gas readings per room to see usage and charge for it."
              action={<Button leadingIcon={<Plus />} onClick={() => setShowForm(true)}>Log reading</Button>}
            />
          ) : (
            <EmptyState
              icon={<Gauge />}
              title={`No ${UTILITY_LABEL[filterUtility]?.toLowerCase() ?? ''} readings`}
              action={<Button variant="secondary" onClick={() => setFilterUtility('all')}>Show all readings</Button>}
            />
          )}
        </div>
      ) : (
        <TableCard>
          <div className="hidden md:block">
            <Table caption="Meter readings">
              <THead>
                <tr>
                  <TH>Room</TH>
                  <TH>Utility</TH>
                  <TH>Date read</TH>
                  <TH align="right">Reading</TH>
                  <TH align="right">Used</TH>
                  <TH align="right">Charge</TH>
                </tr>
              </THead>
              <TBody>
                {filtered.map((r) => {
                  const room = Array.isArray(r.rooms) ? r.rooms[0] : r.rooms
                  return (
                    <TR key={r.id}>
                      <TD className="font-medium">{roomName(room)}</TD>
                      <TD muted>{UTILITY_LABEL[r.utility_type] ?? r.utility_type}</TD>
                      <TD muted>{formatDate(r.reading_date)}</TD>
                      <TD align="right">{formatNumber(r.reading_value, 2)} <span className="text-text-tertiary">{unitLabel(r.unit)}</span></TD>
                      <TD align="right">{r.consumption != null ? <>{formatNumber(r.consumption, 2)} <span className="text-text-tertiary">{unitLabel(r.unit)}</span></> : <span className="text-text-tertiary">First reading</span>}</TD>
                      <TD align="right">{r.charge_amount > 0 ? <Money value={r.charge_amount} /> : <span className="text-text-tertiary">—</span>}</TD>
                    </TR>
                  )
                })}
              </TBody>
            </Table>
          </div>
          <ul role="list" className="divide-y divide-border-muted md:hidden">
            {filtered.map((r) => {
              const room = Array.isArray(r.rooms) ? r.rooms[0] : r.rooms
              return (
                <li key={r.id} className="flex items-start justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium leading-5 text-text-primary">{roomName(room)}</span>
                    <span className="block text-[13px] leading-[18px] text-text-tertiary">
                      {UTILITY_LABEL[r.utility_type] ?? r.utility_type} · {formatDate(r.reading_date)}
                    </span>
                  </span>
                  <span className="num shrink-0 text-right">
                    <span className="block text-sm font-medium text-text-primary">
                      {r.consumption != null ? `${formatNumber(r.consumption, 2)} ${unitLabel(r.unit)} used` : `${formatNumber(r.reading_value, 2)} ${unitLabel(r.unit)}`}
                    </span>
                    {r.charge_amount > 0 && <Money value={r.charge_amount} className="block text-[13px] text-text-secondary" />}
                  </span>
                </li>
              )
            })}
          </ul>
        </TableCard>
      )}
    </div>
  )
}
