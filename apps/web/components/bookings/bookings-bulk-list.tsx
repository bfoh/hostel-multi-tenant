'use client'

import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MoreHorizontal, ArrowUpRight, Users, Trash2, CheckCheck, LogIn, LogOut, BadgeCheck, Ban, X, CalendarDays, ListChecks } from 'lucide-react'

import { Button, IconButton } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { Calendar, DateRangePicker, type DateRangeValue } from '@/components/ui/date-picker'
import { FilterChip } from '@/components/ui/filter-bar'
import { Sheet, SheetTrigger, BottomSheet, SheetFooter } from '@/components/ui/sheet'
import { toast } from '@/components/ui/toaster'
import { formatDate, formatDateRange } from '@/lib/format'
import { cn } from '@/lib/utils'

interface Booking {
  id: string
  booking_ref: string
  status: string
  payment_status: string
  check_in_date: string
  check_out_date?: string | null
  final_amount: number
  paid_amount?: number | null
  group_id?: string | null
  occupant: { first_name: string; last_name: string; phone?: string } | null
  room: { room_number: string; category?: { name: string } | null } | null
}

const BULK_STATUSES = [
  { value: 'confirmed', label: 'Confirm', icon: <BadgeCheck /> },
  { value: 'checked_in', label: 'Check in', icon: <LogIn /> },
  { value: 'checked_out', label: 'Check out', icon: <LogOut /> },
]

function nightsBetween(from?: string | null, to?: string | null) {
  if (!from || !to) return null
  const ms = new Date(to).getTime() - new Date(from).getTime()
  const n = Math.round(ms / 86_400_000)
  return Number.isFinite(n) && n > 0 ? n : null
}

function guestName(b: Booking) {
  const name = [b.occupant?.first_name, b.occupant?.last_name].filter(Boolean).join(' ')
  return name || 'No guest'
}

function stayLabel(b: Booking) {
  return b.check_out_date ? formatDateRange(b.check_in_date, b.check_out_date) : `From ${formatDate(b.check_in_date)}`
}

function balanceOf(b: Booking) {
  if (b.payment_status === 'paid' || b.payment_status === 'refunded' || owesNothing(b.status)) return 0
  const due = (b.final_amount ?? 0) - (b.paid_amount ?? 0)
  return due > 0 ? due : 0
}

/** The payment chip only when it adds something the booking status doesn't
 *  already say ("Not paid" + "Unpaid" is the same fact twice). */
function showPaymentBadge(b: Booking) {
  // A cancelled or no-show booking owes nothing, so "Unpaid" or "Partial" would mislead.
  if (owesNothing(b.status) && b.payment_status !== 'paid' && b.payment_status !== 'refunded') return false
  if (b.payment_status === 'unpaid' && b.status === 'pending_payment') return false
  return Boolean(b.payment_status)
}

const PHONE_PAGE = 20

/** A cancelled or no-show booking owes nothing, whatever its payment status says. */
function owesNothing(status: string) {
  return status === 'cancelled' || status === 'no_show'
}

export function BookingsBulkList({
  bookings,
  canManage = false,
  canUpdate = false,
}: {
  bookings: Booking[]
  canManage?: boolean
  canUpdate?: boolean
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [isPending, startTransition] = useTransition()
  const [busy, setBusy] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [showBulkCancel, setShowBulkCancel] = useState(false)
  const [bulkCancelReason, setBulkCancelReason] = useState('')

  const canSelect = canUpdate || canManage
  // Checkboxes appear only in Select mode, so each row is one Tab stop.
  const [selectMode, setSelectMode] = useState(false)
  const showChecks = canSelect && selectMode
  // Phones render the loaded page 20 rows at a time.
  const [phoneLimit, setPhoneLimit] = useState(PHONE_PAGE)
  const phoneRows = bookings.slice(0, phoneLimit)
  const phoneLeft = bookings.length - phoneRows.length
  const allSelected = bookings.length > 0 && selected.size === bookings.length
  const someSelected = selected.size > 0
  const selectedBookings = bookings.filter((b) => selected.has(b.id))
  const canDeleteSelected =
    selectedBookings.length > 0 && selectedBookings.every((b) => b.status === 'cancelled')
  const working = isPending || busy !== null

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(bookings.map((b) => b.id)))
  }

  function toggle(id: string, on?: boolean) {
    setSelected((prev) => {
      const next = new Set(prev)
      const want = on ?? !next.has(id)
      if (want) next.add(id)
      else next.delete(id)
      return next
    })
  }

  async function deleteSingle(b: Booking) {
    const ok = await confirm({
      title: `Delete booking ${b.booking_ref}?`,
      description: 'This removes the cancelled booking for good. This can’t be undone.',
      confirmLabel: 'Delete booking',
      tone: 'danger',
    })
    if (!ok) return
    setDeletingId(b.id)
    try {
      const res = await fetch('/api/bookings/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [b.id], action: 'delete' }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        toast.error('Couldn’t delete the booking', data?.error ?? 'Delete failed')
      } else {
        toast.success('Booking deleted')
        startTransition(() => router.refresh())
      }
    } catch {
      toast.error('Couldn’t delete the booking', 'Network error. Check your connection and try again.')
    }
    setDeletingId(null)
  }

  async function bulkAction(action: string, value?: string, reason?: string) {
    const ids = Array.from(selected)
    if (ids.length === 0) return
    setBusy(value ?? action)
    try {
      const res = await fetch('/api/bookings/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, action, value, reason }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error('Bulk action failed', data.error ?? 'Bulk action failed')
        return
      }
      if (data.failed?.length) {
        toast.warning(`${data.affected} cancelled; ${data.failed.length} could not be cancelled.`)
      } else {
        toast.success(`${ids.length} booking${ids.length === 1 ? '' : 's'} updated`)
      }
      setSelected(new Set())
      setShowBulkCancel(false)
      setBulkCancelReason('')
      startTransition(() => router.refresh())
    } catch {
      toast.error('Bulk action failed', 'Network error. Check your connection and try again.')
    } finally {
      setBusy(null)
    }
  }

  async function markPaid() {
    const n = selected.size
    const ok = await confirm({
      title: `Record cash paid for ${n} booking${n === 1 ? '' : 's'}?`,
      description: 'The outstanding balance on each selected booking will be recorded as cash received.',
      confirmLabel: 'Record cash paid',
    })
    if (ok) bulkAction('mark_paid')
  }

  async function bulkDelete() {
    const n = selected.size
    const ok = await confirm({
      title: `Delete ${n} cancelled booking${n === 1 ? '' : 's'}?`,
      description: 'This can’t be undone.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (ok) bulkAction('delete')
  }

  function rowMenu(b: Booking) {
    const canDelete = canManage && b.status === 'cancelled'
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton
            label={`Actions for ${b.booking_ref}`}
            icon={<MoreHorizontal />}
            size="sm"
            loading={deletingId === b.id}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem asChild>
            <Link href={`/bookings/${b.id}`}>
              <ArrowUpRight />
              <span className="flex-1">Open booking</span>
            </Link>
          </DropdownMenuItem>
          {b.group_id && (
            <DropdownMenuItem asChild>
              <Link href={`/bookings/groups/${b.group_id}`}>
                <Users />
                <span className="flex-1">View group</span>
              </Link>
            </DropdownMenuItem>
          )}
          {canDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem tone="danger" icon={<Trash2 />} onSelect={() => deleteSingle(b)}>
                Delete booking
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  const deleteHint = 'Only cancelled bookings can be deleted. Cancel them first, or deselect any that aren’t cancelled.'

  function exitSelect() {
    setSelected(new Set())
    setSelectMode(false)
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      {/* ── Select mode toggle ────────────────────────────────────── */}
      {canSelect && !someSelected && (
        <div className="flex min-h-12 items-center justify-between gap-3 border-b border-border-muted px-4 py-1.5">
          <p className="text-[13px] text-text-tertiary">
            {selectMode ? 'Choose bookings to change several at once.' : 'Change several bookings at once.'}
          </p>
          <Button
            size="sm"
            variant={selectMode ? 'ghost' : 'secondary'}
            leadingIcon={selectMode ? <X /> : <ListChecks />}
            onClick={() => (selectMode ? exitSelect() : setSelectMode(true))}
            aria-pressed={selectMode}
          >
            {selectMode ? 'Done' : 'Select'}
          </Button>
        </div>
      )}

      {/* ── Bulk bar (desktop: band above the table) ─────────────── */}
      {someSelected && (
        <div
          role="region"
          aria-label="Bulk actions"
          className="hidden flex-wrap items-center gap-2 border-b border-brand/20 bg-brand-subtle px-4 py-2 md:flex"
        >
          <span className="mr-1 text-sm font-medium text-brand">
            <span className="num">{selected.size}</span> selected
          </span>
          {canUpdate &&
            BULK_STATUSES.map((s) => (
              <Button
                key={s.value}
                size="sm"
                variant="secondary"
                leadingIcon={s.icon}
                loading={busy === s.value}
                disabled={working}
                onClick={() => bulkAction('set_status', s.value)}
              >
                {s.label}
              </Button>
            ))}
          {canUpdate && (
            <Button size="sm" variant="secondary" leadingIcon={<CheckCheck />} loading={busy === 'mark_paid'} disabled={working} onClick={markPaid}>
              Record cash paid
            </Button>
          )}
          {canManage && (
            <Button size="sm" variant="danger-outline" leadingIcon={<Ban />} disabled={working} onClick={() => setShowBulkCancel(true)}>
              Cancel bookings
            </Button>
          )}
          {canManage && (
            <Button
              size="sm"
              variant="danger-ghost"
              leadingIcon={<Trash2 />}
              loading={busy === 'delete'}
              disabled={working || !canDeleteSelected}
              title={canDeleteSelected ? undefined : deleteHint}
              onClick={bulkDelete}
            >
              Delete
            </Button>
          )}
          <Button size="sm" variant="ghost" className="ml-auto" leadingIcon={<X />} onClick={exitSelect}>
            Done
          </Button>
        </div>
      )}

      {/* ── Desktop / tablet table ────────────────────────────────── */}
      <div className="hidden md:block">
        <Table caption="Bookings">
          <THead>
            <tr>
              {showChecks && (
                <TH className="w-10">
                  <Checkbox
                    aria-label={allSelected ? 'Deselect all bookings' : 'Select all bookings'}
                    checked={allSelected ? true : someSelected ? 'indeterminate' : false}
                    onCheckedChange={toggleAll}
                  />
                </TH>
              )}
              <TH>Ref</TH>
              <TH>Guest</TH>
              <TH>Room</TH>
              <TH>Stay</TH>
              <TH>Status</TH>
              <TH className="hidden lg:table-cell">Payment</TH>
              <TH align="right">Amount</TH>
              <TH className="w-px">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <TBody>
            {bookings.map((b) => {
              const isSelected = selected.has(b.id)
              const nights = nightsBetween(b.check_in_date, b.check_out_date)
              const due = balanceOf(b)
              return (
                <TR key={b.id} href={`/bookings/${b.id}`} selected={isSelected}>
                  {showChecks && (
                    <TD className="relative z-[1] w-10">
                      <Checkbox
                        aria-label={`Select ${b.booking_ref}`}
                        checked={isSelected}
                        onCheckedChange={(v) => toggle(b.id, v === true)}
                      />
                    </TD>
                  )}
                  <TD className="whitespace-nowrap">
                    <RowLink href={`/bookings/${b.id}`} className="font-mono text-[13px] font-medium">
                      {b.booking_ref}
                    </RowLink>
                    {b.group_id && (
                      <Badge variant="brand" className="relative z-[1] ml-2 align-middle">
                        Group
                      </Badge>
                    )}
                  </TD>
                  <TD>
                    <p className="max-w-[220px] truncate font-medium">{guestName(b)}</p>
                    {b.occupant?.phone && <p className="num text-[13px] text-text-tertiary">{b.occupant.phone}</p>}
                  </TD>
                  <TD className="whitespace-nowrap">
                    <p>{b.room ? b.room.room_number : '—'}</p>
                    {b.room?.category && (
                      <p className="max-w-[160px] truncate text-[13px] text-text-tertiary">{b.room.category.name}</p>
                    )}
                  </TD>
                  <TD className="whitespace-nowrap">
                    <p className="num">{stayLabel(b)}</p>
                    {nights && (
                      <p className="num text-[13px] text-text-tertiary">
                        {nights} night{nights === 1 ? '' : 's'}
                      </p>
                    )}
                  </TD>
                  <TD>
                    <StatusBadge status={b.status} />
                    {showPaymentBadge(b) && (
                      <div className="mt-1 lg:hidden">
                        <StatusBadge status={b.payment_status} domain="payment" />
                      </div>
                    )}
                  </TD>
                  <TD className="hidden lg:table-cell">
                    {/* Its own column, so "Unpaid" shows even beside "Not paid". */}
                    {b.payment_status && !(owesNothing(b.status) && b.payment_status !== 'paid' && b.payment_status !== 'refunded') ? (
                      <StatusBadge status={b.payment_status} domain="payment" />
                    ) : (
                      <span className="text-text-tertiary">
                        <span aria-hidden="true">—</span>
                        <span className="sr-only">Nothing owed</span>
                      </span>
                    )}
                  </TD>
                  <TD align="right" className="whitespace-nowrap">
                    <Money value={b.final_amount} className="font-medium" />
                    {due > 0 && (
                      <p className="text-[13px] text-text-tertiary">
                        <Money value={due} /> due
                      </p>
                    )}
                  </TD>
                  <TD actions>{rowMenu(b)}</TD>
                </TR>
              )
            })}
          </TBody>
        </Table>
      </div>

      {/* ── Phone list ───────────────────────────────────────────── */}
      <ul role="list" className="divide-y divide-border-muted md:hidden">
        {phoneRows.map((b) => {
          const isSelected = selected.has(b.id)
          const due = balanceOf(b)
          return (
            <li key={b.id} className={cn('flex items-stretch', isSelected && 'bg-brand-subtle/60')}>
              {showChecks && (
                // The whole 48 px column (full row height) is the hit area, not just the box.
                <label className="flex min-h-11 w-12 shrink-0 cursor-pointer items-start justify-center self-stretch pt-[18px]">
                  <Checkbox
                    aria-label={`Select ${b.booking_ref}`}
                    checked={isSelected}
                    onCheckedChange={(v) => toggle(b.id, v === true)}
                  />
                </label>
              )}
              <Link
                href={`/bookings/${b.id}`}
                className={cn(
                  'flex min-w-0 flex-1 flex-col gap-1.5 py-3 pr-4 transition-colors duration-fast active:bg-surface-sunken focus-visible:outline-offset-[-2px]',
                  !showChecks && 'pl-4',
                )}
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-[15px] font-medium text-text-primary">{guestName(b)}</span>
                    <span className="truncate text-[13px] text-text-tertiary">
                      <span className="font-mono">{b.booking_ref}</span>
                      {' · '}
                      {b.room ? `Room ${b.room.room_number}` : 'No room yet'}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-0.5 text-right">
                    <Money value={b.final_amount} className="text-sm font-medium" />
                    {due > 0 && (
                      <span className="whitespace-nowrap text-[12px] text-text-tertiary">
                        <Money value={due} /> due
                      </span>
                    )}
                  </span>
                </span>
                <span className="num text-[13px] text-text-secondary">{stayLabel(b)}</span>
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  <StatusBadge status={b.status} />
                  {showPaymentBadge(b) && <StatusBadge status={b.payment_status} domain="payment" />}
                  {b.group_id && <Badge variant="brand" dot>Group</Badge>}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      {phoneLeft > 0 && (
        <div className="border-t border-border-muted p-3 md:hidden">
          <Button variant="secondary" block onClick={() => setPhoneLimit((n) => n + PHONE_PAGE)}>
            Show {Math.min(PHONE_PAGE, phoneLeft)} more
            <span className="num font-normal text-text-tertiary">({phoneLeft} left)</span>
          </Button>
        </div>
      )}

      {/* ── Phone bulk bar (above the tab bar) ───────────────────── */}
      {someSelected && (
        <div
          role="region"
          aria-label="Bulk actions"
          className="fixed inset-x-3 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+12px)] z-30 flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 shadow-lg md:hidden"
        >
          <span className="flex-1 text-sm font-medium text-text-primary">
            <span className="num">{selected.size}</span> selected
          </span>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
          {(canUpdate || canManage) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" loading={working}>
                  Actions
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="top" className="w-56">
                {canUpdate &&
                  BULK_STATUSES.map((s) => (
                    <DropdownMenuItem key={s.value} icon={s.icon} onSelect={() => bulkAction('set_status', s.value)}>
                      {s.label}
                    </DropdownMenuItem>
                  ))}
                {canUpdate && (
                  <DropdownMenuItem icon={<CheckCheck />} onSelect={markPaid}>
                    Record cash paid
                  </DropdownMenuItem>
                )}
                {canManage && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem tone="danger" icon={<Ban />} onSelect={() => setShowBulkCancel(true)}>
                      Cancel bookings
                    </DropdownMenuItem>
                    <DropdownMenuItem tone="danger" icon={<Trash2 />} disabled={!canDeleteSelected} onSelect={bulkDelete}>
                      {canDeleteSelected ? 'Delete' : 'Delete (cancelled only)'}
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}

      {/* ── Bulk cancel dialog ───────────────────────────────────── */}
      <Dialog open={showBulkCancel} onOpenChange={(o) => !working && setShowBulkCancel(o)}>
        <DialogContent
          size="sm"
          title={`Cancel ${selected.size} booking${selected.size === 1 ? '' : 's'}`}
          description="Only pending or confirmed bookings can be cancelled. One reason will be recorded on every selected booking."
        >
          <Field label="Cancellation reason" help="At least 3 characters.">
            <Textarea
              value={bulkCancelReason}
              onChange={(event) => setBulkCancelReason(event.target.value)}
              maxLength={500}
              rows={4}
              autoFocus
            />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setShowBulkCancel(false)} disabled={working}>
              Keep bookings
            </Button>
            <Button
              variant="danger"
              loading={busy === 'cancel'}
              onClick={() => bulkAction('cancel', undefined, bulkCancelReason.trim())}
              disabled={working || bulkCancelReason.trim().length < 3}
            >
              Confirm cancellation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/* ── Check-in date filter ─────────────────────────────────────────────────
 * One pair of hidden inputs (`from`, `to`: the same GET params as before).
 * Desktop: the kit's range picker. Phone: a "Dates" chip that opens the
 * calendar in a bottom sheet and applies on "Show bookings".
 */

function ymd(d?: Date) {
  if (!d) return undefined
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function parseYmd(s?: string) {
  if (!s) return undefined
  const [y, m, dd] = s.split('-').map(Number)
  return y && m && dd ? new Date(y, m - 1, dd) : undefined
}

export function BookingsDateFilter({
  from,
  to,
  presets,
}: {
  from?: string
  to?: string
  presets: { label: string; from: string; to: string }[]
}) {
  const [range, setRange] = useState<DateRangeValue>({ from: from || undefined, to: to || undefined })
  const [open, setOpen] = useState(false)
  const formRef = useRef<HTMLSpanElement>(null)
  const label = range.from ? formatDateRange(range.from, range.to ?? range.from) : 'Dates'

  function submit(next: DateRangeValue) {
    setRange(next)
    setOpen(false)
    // Let the hidden inputs pick up the new values, then submit the GET form.
    requestAnimationFrame(() => formRef.current?.closest('form')?.requestSubmit())
  }

  return (
    <>
      <span ref={formRef} hidden>
        <input type="hidden" name="from" value={range.from ?? ''} />
        <input type="hidden" name="to" value={range.to ?? ''} />
      </span>

      {/* Desktop / tablet */}
      <DateRangePicker
        value={range}
        onValueChange={setRange}
        placeholder="Check-in dates"
        aria-label="Check-in date range"
        presets={presets}
        className="hidden w-auto min-w-[220px] shrink-0 md:flex"
      />

      {/* Phone */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <FilterChip active={!!range.from} className="h-11 w-full justify-start rounded-md md:hidden" aria-label={range.from ? `Check-in dates: ${label}` : 'Filter by check-in dates'}>
            <CalendarDays className="size-4" aria-hidden="true" />
            {label}
          </FilterChip>
        </SheetTrigger>
        <BottomSheet title="Check-in dates" description="Show bookings that start in this range.">
          <div className="flex flex-col gap-4">
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
              {presets.map((p) => (
                <FilterChip
                  key={p.label}
                  active={range.from === p.from && range.to === p.to}
                  onClick={() => setRange({ from: p.from, to: p.to })}
                >
                  {p.label}
                </FilterChip>
              ))}
            </div>
            <div className="flex justify-center">
              <Calendar
                mode="range"
                numberOfMonths={1}
                selected={range.from ? { from: parseYmd(range.from), to: parseYmd(range.to) } : undefined}
                defaultMonth={parseYmd(range.from)}
                onSelect={(r) => setRange({ from: ymd(r?.from), to: ymd(r?.to) })}
              />
            </div>
          </div>
          <SheetFooter>
            <Button variant="secondary" onClick={() => submit({})} disabled={!range.from && !from}>
              Clear dates
            </Button>
            <Button onClick={() => submit(range)}>Show bookings</Button>
          </SheetFooter>
        </BottomSheet>
      </Sheet>
    </>
  )
}
