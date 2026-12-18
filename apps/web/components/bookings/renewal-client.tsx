'use client'

import { useState } from 'react'
import Link from 'next/link'
import { RefreshCw, Bell, Copy, Check, CalendarClock, ChevronDown } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { CheckboxField } from '@/components/ui/checkbox'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { StatStrip, Stat } from '@/components/ui/stat'
import { toast } from '@/components/ui/toaster'
import { formatDate, formatDateRange } from '@/lib/format'
import { cn } from '@/lib/utils'

interface Booking {
  id: string; booking_ref: string; status: string
  check_in_date: string; check_out_date: string
  rate_per_unit: number; rate_unit: string
  final_amount: number; paid_amount: number
  occupants: any; rooms: any
}

function daysUntil(date: string) {
  return Math.ceil((new Date(date).getTime() - Date.now()) / 86400000)
}

function urgency(days: number): { variant: 'danger' | 'warning' | 'default'; label: string } {
  const label = days <= 0 ? 'Ends today' : days === 1 ? '1 day left' : `${days} days left`
  if (days <= 7) return { variant: 'danger', label }
  if (days <= 14) return { variant: 'warning', label }
  return { variant: 'default', label }
}

export function RenewalClient({
  initialBookings,
  paystackEnabled = false,
}: {
  initialBookings: Booking[]
  paystackEnabled?: boolean
}) {
  const [bookings, setBookings] = useState(initialBookings)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [renewingId, setRenewingId] = useState<string | null>(null)
  const [newDate, setNewDate]   = useState('')
  const [notes, setNotes]       = useState('')
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [smsId, setSmsId]       = useState<string | null>(null)
  const [generatePayLink, setGeneratePayLink] = useState(false)
  const [sendSms, setSendSms]   = useState(true)
  const [payLink, setPayLink]   = useState<{ url: string; smsSent: boolean } | null>(null)
  const [copied, setCopied]     = useState(false)

  async function renew(bookingId: string) {
    if (!newDate) { setError('Select a new check-out date'); return }
    setSaving(true); setError(null); setRenewingId(bookingId); setPayLink(null)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/renew`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          new_check_out_date: newDate,
          notes:              notes || undefined,
          generate_pay_link:  generatePayLink,
          send_sms:           generatePayLink && sendSms,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')

      if (data.payment?.authorization_url) {
        setPayLink({ url: data.payment.authorization_url, smsSent: !!(generatePayLink && sendSms) })
      } else {
        setBookings((prev) => prev.filter((b) => b.id !== bookingId))
        setExpanded(null); setNewDate(''); setNotes('')
        toast.success('Stay renewed', `New check-out ${formatDate(newDate)}.`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false); setRenewingId(null)
    }
  }

  async function copyPayLink() {
    if (!payLink) return
    try {
      await navigator.clipboard.writeText(payLink.url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* clipboard unavailable */ }
  }

  async function sendReminder(booking: Booking) {
    setSmsId(booking.id)
    const occ = Array.isArray(booking.occupants) ? booking.occupants[0] : booking.occupants
    try {
      const res = await fetch('/api/communications/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target:   'manual',
          channels: { sms: true },
          message:  `Hi ${occ?.first_name ?? 'there'}, your stay at our hostel ends on ${booking.check_out_date}. Please contact us to renew or arrange checkout. Ref: ${booking.booking_ref}`,
          phone_numbers: occ?.phone ? [occ.phone] : [],
        }),
      })
      if (res.ok) toast.success('Reminder sent', occ?.phone ? `SMS to ${occ.phone}` : undefined)
      else toast.error('Couldn’t send the reminder', 'Try again in a moment.')
    } catch {
      toast.error('Couldn’t send the reminder', 'Network error. Check your connection.')
    } finally {
      setSmsId(null)
    }
  }

  function toggle(id: string, isOpen: boolean) {
    setExpanded(isOpen ? null : id)
    setError(null)
    setNewDate('')
    setPayLink(null)
  }

  if (bookings.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-surface">
        <EmptyState
          icon={<CalendarClock />}
          title="No stays ending in the next 30 days"
          description="Confirmed and checked-in bookings show here a month before check-out, so you can renew them or send a reminder in good time."
          action={
            <Button asChild variant="secondary">
              <Link href="/bookings">View all bookings</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const week = bookings.filter((b) => daysUntil(b.check_out_date) <= 7).length
  const fortnight = bookings.filter((b) => { const d = daysUntil(b.check_out_date); return d > 7 && d <= 14 }).length
  const later = bookings.length - week - fortnight

  return (
    <div className="flex flex-col gap-5">
      <StatStrip columns={3} className="[&>div]:grid-cols-3">
        <Stat label="Within 7 days" value={week} tone={week > 0 ? 'danger' : undefined} />
        <Stat label="8–14 days" value={fortnight} />
        <Stat label="15–30 days" value={later} />
      </StatStrip>

      <ul role="list" className="flex flex-col gap-3">
        {bookings.map((b) => {
          const occ    = Array.isArray(b.occupants) ? b.occupants[0] : b.occupants
          const room   = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms
          const cat    = room ? (Array.isArray(room.room_categories) ? room.room_categories[0] : room.room_categories) : null
          const days   = daysUntil(b.check_out_date)
          const urg    = urgency(days)
          const isOpen = expanded === b.id
          const balance = b.final_amount - b.paid_amount
          const name = occ ? `${occ.first_name} ${occ.last_name}` : '—'

          return (
            <li key={b.id} className={cn('overflow-hidden rounded-lg border bg-surface transition-colors duration-fast', isOpen ? 'border-border-strong' : 'border-border')}>
              <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <Badge variant={urg.variant} className="mt-0.5 w-[88px] shrink-0 justify-center">{urg.label}</Badge>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Link href={`/bookings/${b.id}`} className="truncate text-[15px] font-medium text-text-primary hover:underline underline-offset-4">
                        {name}
                      </Link>
                      <StatusBadge status={b.status} />
                    </p>
                    <p className="mt-1 truncate text-[13px] text-text-tertiary">
                      <span className="font-mono">{b.booking_ref}</span>
                      {room ? ` · Room ${room.room_number}` : ''}
                      {cat ? ` · ${cat.name}` : ''}
                    </p>
                    <p className="num mt-0.5 text-[13px] text-text-secondary">
                      {formatDateRange(b.check_in_date, b.check_out_date)}
                      {balance > 0 && (
                        <span className="text-text-tertiary"> · <Money value={balance} /> due</span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    leadingIcon={<Bell />}
                    loading={smsId === b.id}
                    onClick={() => sendReminder(b)}
                    title="Send an SMS reminder"
                  >
                    Remind
                  </Button>
                  <Button
                    variant={isOpen ? 'soft' : 'secondary'}
                    size="sm"
                    leadingIcon={<RefreshCw />}
                    trailingIcon={<ChevronDown className={cn('transition-transform duration-fast motion-reduce:transition-none', isOpen && 'rotate-180')} />}
                    aria-expanded={isOpen}
                    aria-controls={`renew-${b.id}`}
                    onClick={() => toggle(b.id, isOpen)}
                  >
                    Renew
                  </Button>
                </div>
              </div>

              {isOpen && (
                <div id={`renew-${b.id}`} className="border-t border-border-muted bg-surface-raised px-4 py-4 sm:px-5">
                  <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                    <Field label="New check-out date" required error={error ?? undefined}>
                      <DatePicker value={newDate} onValueChange={(v) => { setNewDate(v); setError(null) }} min={b.check_out_date} placeholder="Choose date" />
                    </Field>
                    <Field label="Notes" optional>
                      <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Second semester" />
                    </Field>
                    <Button
                      leadingIcon={<RefreshCw />}
                      loading={saving && renewingId === b.id}
                      disabled={saving || !newDate}
                      onClick={() => renew(b.id)}
                    >
                      Renew stay
                    </Button>
                  </div>

                  <p className="mt-3 text-[13px] text-text-tertiary">
                    Currently ends {formatDate(b.check_out_date)}. Balance due now:{' '}
                    <Money value={balance} className="font-medium text-text-primary" />
                  </p>

                  {paystackEnabled && (
                    <div className="mt-4 flex flex-col gap-3 rounded-md border border-border bg-surface p-3">
                      <CheckboxField
                        label="Create a Paystack pay link for the new balance"
                        checked={generatePayLink}
                        onCheckedChange={(v) => setGeneratePayLink(v === true)}
                      />
                      {generatePayLink && (
                        <CheckboxField
                          className="pl-7"
                          label="Send the link to the occupant by SMS"
                          checked={sendSms}
                          onCheckedChange={(v) => setSendSms(v === true)}
                        />
                      )}
                    </div>
                  )}

                  {payLink && expanded === b.id && (
                    <Alert tone="success" title={`Renewed · pay link ready${payLink.smsSent ? ' · SMS sent' : ''}`} className="mt-4">
                      <div className="mt-2 flex gap-2">
                        <Input
                          readOnly
                          value={payLink.url}
                          aria-label="Pay link"
                          className="font-mono text-[13px]"
                          onFocus={(e) => e.currentTarget.select()}
                        />
                        <Button variant="secondary" leadingIcon={copied ? <Check /> : <Copy />} onClick={copyPayLink}>
                          {copied ? 'Copied' : 'Copy'}
                        </Button>
                      </div>
                    </Alert>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
