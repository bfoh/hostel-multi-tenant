'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Check, ChevronDown, Inbox, RotateCcw, SearchX } from 'lucide-react'
import { DraftReviewPanel, approveDraft, type DraftRow } from './draft-review-panel'
import { Button } from '@/components/ui/button'
import { Money } from '@/components/ui/money'
import { StatusBadge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { SearchInput } from '@/components/ui/filter-bar'
import { EmptyState, Alert } from '@/components/ui/feedback'
import { TableCard, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { formatDate, formatMoney } from '@/lib/format'

interface PendingRow extends DraftRow {
  booking: DraftRow['booking'] & {
    room: { room_number: string | null; block: string | null } | null
  }
}

interface ProcessedRow {
  id:               string
  amount:           number
  status:           'success' | 'failed'
  draft_number:     string | null
  draft_bank_name:  string | null
  approved_at:      string | null
  approved_by:      string | null
  rejected_at:      string | null
  rejected_by:      string | null
  rejected_reason:  string | null
  created_at:       string
  booking:          { booking_ref: string; occupant: { first_name: string; last_name: string } | null }
}

interface Props {
  tenantId:                 string
  initialPending:           PendingRow[]
  initialRecentlyProcessed: ProcessedRow[]
}

function isStale(iso: string) {
  return Date.now() - new Date(iso).getTime() > 24 * 60 * 60 * 1000
}

function residentName(o: { first_name: string; last_name: string } | null | undefined) {
  return [o?.first_name, o?.last_name].filter(Boolean).join(' ') || 'Resident'
}

export function DraftQueue({ tenantId, initialPending, initialRecentlyProcessed }: Props) {
  const [pending, setPending] = useState<PendingRow[]>(initialPending)
  const [processed, setProcessed] = useState<ProcessedRow[]>(initialRecentlyProcessed)
  const [showProcessed, setShowProcessed] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [rejectFirst, setRejectFirst] = useState(false)
  const [approvingId, setApprovingId] = useState<string | null>(null)
  const confirm = useConfirm()
  const [reconnecting, setReconnecting] = useState(false)
  const [live, setLive] = useState(false)
  const [search, setSearch] = useState('')
  const supabaseRef = useRef(createClient())

  const refreshAll = useCallback(async () => {
    const sb = supabaseRef.current
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const [{ data: fresh }, { data: freshProcessed }] = await Promise.all([
      sb.from('booking_payments')
        .select(`
          id, amount, draft_number, draft_bank_name, draft_deposit_date, draft_note,
          draft_file_path, created_at,
          booking:bookings!inner(
            id, booking_ref, final_amount, paid_amount,
            occupant:occupants(id, first_name, last_name, phone),
            room:rooms(room_number, block)
          )
        `)
        .eq('tenant_id', tenantId)
        .eq('method', 'bank_draft' as any)
        .eq('status', 'pending')
        .order('created_at', { ascending: true }),
      sb.from('booking_payments')
        .select(`
          id, amount, status, draft_number, draft_bank_name,
          approved_at, approved_by, rejected_at, rejected_by, rejected_reason, created_at,
          booking:bookings!inner(booking_ref, occupant:occupants(first_name, last_name))
        `)
        .eq('tenant_id', tenantId)
        .eq('method', 'bank_draft' as any)
        .in('status', ['success', 'failed'])
        // Filter on the action timestamp, not submission time — a draft
        // submitted long ago and just approved should still appear here.
        .or(`approved_at.gte.${cutoff},rejected_at.gte.${cutoff}`)
        .order('created_at', { ascending: false })
        .limit(50),
    ])
    setPending((fresh as unknown as PendingRow[]) ?? [])
    setProcessed((freshProcessed as unknown as ProcessedRow[]) ?? [])
  }, [tenantId])

  useEffect(() => {
    const sb = supabaseRef.current
    const channel = sb
      .channel(`tenant-drafts-${tenantId}`)
      .on(
        'postgres_changes',
        {
          event:  '*',
          schema: 'public',
          table:  'booking_payments',
          filter: `tenant_id=eq.${tenantId}`,
        },
        () => { refreshAll() },
      )
      .subscribe((status) => {
        setLive(status === 'SUBSCRIBED')
        if (status === 'SUBSCRIBED')                setReconnecting(false)
        else if (status === 'CHANNEL_ERROR' ||
                 status === 'TIMED_OUT')            setReconnecting(true)
      })
    return () => { sb.removeChannel(channel) }
  }, [tenantId, refreshAll])

  // The socket can blip on a normal load. Only call it out after ~5 s down.
  const [showReconnectBanner, setShowReconnectBanner] = useState(false)
  useEffect(() => {
    if (!reconnecting) { setShowReconnectBanner(false); return }
    const t = window.setTimeout(() => setShowReconnectBanner(true), 5000)
    return () => window.clearTimeout(t)
  }, [reconnecting])

  const selected = pending.find(p => p.id === selectedId) ?? null
  const searchTerms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matchesSearch = (values: Array<string | null | undefined>) => {
    if (searchTerms.length === 0) return true
    const haystack = values.filter(Boolean).join(' ').toLowerCase()
    return searchTerms.every(term => haystack.includes(term))
  }
  const visiblePending = pending.filter(row => matchesSearch([
    row.booking.booking_ref,
    row.booking.occupant?.first_name,
    row.booking.occupant?.last_name,
    row.booking.occupant?.phone,
    row.booking.room?.room_number,
    row.booking.room?.block,
    row.draft_number,
    row.draft_bank_name,
    row.draft_deposit_date,
    row.draft_note,
  ]))
  const visibleProcessed = processed.filter(row => matchesSearch([
    row.booking.booking_ref,
    row.booking.occupant?.first_name,
    row.booking.occupant?.last_name,
    row.draft_number,
    row.draft_bank_name,
    row.status,
    row.rejected_reason,
  ]))

  function open(id: string, reject = false) {
    setRejectFirst(reject)
    setSelectedId(id)
  }

  async function quickApprove(row: PendingRow) {
    const ok = await confirm({
      title: `Approve ${formatMoney(row.amount)} from ${residentName(row.booking.occupant)}?`,
      description: 'Only approve once you have seen this deposit on your bank statement. The payment is recorded on the booking and the resident is notified.',
      confirmLabel: 'Approve draft',
    })
    if (!ok) return
    setApprovingId(row.id)
    try {
      await approveDraft(row.id)
      toast.success('Draft approved', `${formatMoney(row.amount)} added to ${row.booking.booking_ref}.`)
      refreshAll()
    } catch (e: any) {
      toast.error('Couldn’t approve the draft', e?.message)
    } finally {
      setApprovingId(null)
    }
  }

  const searching = searchTerms.length > 0

  return (
    <div>
      {showReconnectBanner && (
        <Alert tone="info" className="mb-4">Reconnecting to live updates… New drafts will appear once it’s back.</Alert>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-text-secondary">
          <span className="font-semibold text-text-primary">{visiblePending.length}</span>
          {searching ? ` of ${pending.length}` : ''} waiting · oldest first
          <span className="ml-3 inline-flex items-center gap-1.5 align-middle text-[13px] text-text-tertiary">
            <span aria-hidden="true" className={live ? 'size-1.5 rounded-full bg-success-solid' : 'size-1.5 rounded-full bg-neutral-solid'} />
            {live ? 'Live' : 'Connecting'}
          </span>
        </p>
        <div className="w-full sm:max-w-xs">
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch('')}
            placeholder="Search drafts"
            aria-label="Search bank drafts"
          />
        </div>
      </div>

      <TableCard>
        {visiblePending.length === 0 ? (
          searching ? (
            <EmptyState
              icon={<SearchX />}
              title="No drafts match your search"
              description="Try a resident name, booking reference, draft number or bank."
              action={<Button variant="secondary" onClick={() => setSearch('')}>Clear search</Button>}
            />
          ) : (
            <EmptyState
              icon={<Inbox />}
              title="No drafts to check"
              description="When a resident uploads a bank draft it appears here straight away."
            />
          )
        ) : (
          <>
            <div className="hidden md:block">
              <Table caption="Bank drafts waiting for review">
                <THead>
                  <TR>
                    <TH>Resident</TH>
                    <TH align="right">Amount</TH>
                    <TH className="hidden lg:table-cell">Draft</TH>
                    <TH>Deposited</TH>
                    <TH>Submitted</TH>
                    <TH><span className="sr-only">Actions</span></TH>
                  </TR>
                </THead>
                <TBody>
                  {visiblePending.map(row => {
                    const occ = row.booking.occupant
                    const room = row.booking.room
                    return (
                      <TR key={row.id} selected={selectedId === row.id}>
                        <TD>
                          <button type="button" onClick={() => open(row.id)} className="flex items-center gap-3 text-left">
                            <Avatar name={residentName(occ)} size="md" />
                            <span className="min-w-0">
                              <span className="block font-medium text-text-primary hover:underline underline-offset-4">{residentName(occ)}</span>
                              <span className="block text-xs text-text-tertiary">
                                {room?.room_number ? `Room ${room.room_number} · ` : ''}<span className="ref-number">{row.booking.booking_ref}</span>
                              </span>
                            </span>
                          </button>
                        </TD>
                        <TD align="right" className="font-medium"><Money value={row.amount} /></TD>
                        <TD muted className="hidden lg:table-cell">
                          <span className="block">{row.draft_bank_name ?? '—'}</span>
                          {row.draft_number && <span className="ref-number block text-xs text-text-tertiary">{row.draft_number}</span>}
                        </TD>
                        <TD muted className="whitespace-nowrap">{row.draft_deposit_date ? formatDate(row.draft_deposit_date) : '—'}</TD>
                        <TD muted>
                          <span className="block whitespace-nowrap">{formatDate(row.created_at)}</span>
                          {isStale(row.created_at) && <StatusBadge status="waiting" label="Over a day" size="sm" className="mt-0.5" />}
                        </TD>
                        <TD actions>
                          <div className="flex items-center justify-end gap-2">
                            <Button size="sm" variant="ghost" onClick={() => open(row.id)}>Review</Button>
                            <Button size="sm" variant="secondary" onClick={() => open(row.id, true)}>Reject</Button>
                            <Button size="sm" leadingIcon={<Check />} loading={approvingId === row.id} onClick={() => quickApprove(row)}>Approve</Button>
                          </div>
                        </TD>
                      </TR>
                    )
                  })}
                </TBody>
              </Table>
            </div>

            <ul role="list" className="divide-y divide-border-muted md:hidden">
              {visiblePending.map(row => {
                const occ = row.booking.occupant
                return (
                  <li key={row.id} className="px-4 py-3">
                    <button type="button" onClick={() => open(row.id)} className="flex w-full items-start justify-between gap-3 text-left">
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-medium text-text-primary">{residentName(occ)}</span>
                        <span className="block truncate text-[13px] text-text-tertiary">
                          {row.draft_bank_name ?? 'Bank draft'} · deposited {row.draft_deposit_date ? formatDate(row.draft_deposit_date) : '—'}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <Money value={row.amount} className="text-sm font-medium" />
                        {isStale(row.created_at) && <StatusBadge status="waiting" label="Over a day" size="sm" />}
                      </span>
                    </button>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Button variant="secondary" onClick={() => open(row.id, true)}>Reject</Button>
                      <Button leadingIcon={<Check />} loading={approvingId === row.id} onClick={() => quickApprove(row)}>Approve</Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </TableCard>

      <details className="group mt-6 rounded-lg border border-border bg-surface" open={showProcessed} onToggle={(e) => setShowProcessed((e.target as HTMLDetailsElement).open)}>
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-text-primary [&::-webkit-details-marker]:hidden">
          <span>Processed in the last 24 hours <span className="num font-normal text-text-tertiary">· {visibleProcessed.length}</span></span>
          <ChevronDown className="size-4 text-text-tertiary transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="border-t border-border-muted">
          {visibleProcessed.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-text-secondary">
              {searching ? 'No processed drafts match your search.' : 'Nothing processed in the last 24 hours.'}
            </p>
          ) : (
            <ul role="list" className="divide-y divide-border-muted">
              {visibleProcessed.map(p => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
                  <StatusBadge status={p.status === 'success' ? 'approved' : 'rejected'} />
                  <span className="font-medium text-text-primary">{residentName(p.booking.occupant)}</span>
                  <Money value={p.amount} />
                  <span className="ref-number text-xs text-text-tertiary">{p.booking.booking_ref}</span>
                  {p.status === 'failed' && p.rejected_reason && (
                    <span className="w-full truncate text-[13px] text-text-secondary sm:w-auto" title={p.rejected_reason}>“{p.rejected_reason}”</span>
                  )}
                  {p.status === 'success' && p.approved_at && (
                    <UndoLink id={p.id} approvedAt={p.approved_at} onUndo={refreshAll} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>

      <DraftReviewPanel
        row={selected}
        startInReject={rejectFirst}
        onClose={() => setSelectedId(null)}
        onProcessed={() => { setSelectedId(null); refreshAll() }}
      />
    </div>
  )
}

/**
 * 5-minute Undo link. Hides itself client-side once the window expires;
 * server-side route enforces the same window and returns 410 if abused.
 */
function UndoLink({ id, approvedAt, onUndo }: { id: string; approvedAt: string; onUndo: () => void }) {
  const FIVE_MIN = 5 * 60 * 1000
  const [remaining, setRemaining] = useState(() => Math.max(0, FIVE_MIN - (Date.now() - new Date(approvedAt).getTime())))
  const [busy,      setBusy]      = useState(false)
  const [error,     setError]     = useState<string | null>(null)

  // Single mount-time interval; the functional updater drains remaining and
  // self-clears at zero. Putting `remaining` in the dep array would
  // re-create the interval on every tick (resets the 1s clock on any
  // unrelated re-render).
  useEffect(() => {
    const t = setInterval(() => {
      setRemaining(r => {
        const next = Math.max(0, r - 1000)
        if (next === 0) clearInterval(t)
        return next
      })
    }, 1000)
    return () => clearInterval(t)
  }, [])

  if (remaining <= 0) return null

  const sec = Math.ceil(remaining / 1000)
  const label = sec >= 60 ? `${Math.ceil(sec / 60)}m` : `${sec}s`

  async function undo() {
    setBusy(true); setError(null)
    try {
      const res = await fetch(`/api/bank-drafts/${id}/undo`, { method: 'POST' })
      if (!res.ok) {
        const d = await res.json().catch(() => null)
        throw new Error(d?.error ?? 'Undo failed')
      }
      onUndo()
    } catch (e: any) {
      setError(e.message); setBusy(false)
    }
  }

  return (
    <div className="ml-auto flex items-center gap-2">
      {error && <span className="text-xs text-danger">{error}</span>}
      <Button size="xs" variant="secondary" onClick={undo} loading={busy} leadingIcon={<RotateCcw />} title={`Undo within ${label}`}>
        Undo · {label}
      </Button>
    </div>
  )
}
