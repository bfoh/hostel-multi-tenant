'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { Check, CheckCircle2, Maximize2, Minimize2, RotateCcw, SearchX, TriangleAlert, X } from 'lucide-react'

import { Button, IconButton } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { Alert } from '@/components/ui/alert'
import { Money } from '@/components/ui/money'
import { StatusBadge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/feedback'
import { formatDate, formatTime } from '@/lib/format'
import { inertOthers } from '@/lib/client/inert-others'
import { cn } from '@/lib/utils'

type Phase = 'idle' | 'loading' | 'found' | 'confirming' | 'success' | 'error'

export interface BookingResult {
  id: string
  booking_ref: string
  status: string
  check_in_date: string
  check_out_date: string
  final_amount: number
  paid_amount: number
  occupants: { first_name: string; last_name: string; phone?: string; photo_url?: string } | null
  rooms: { room_number: string; block?: string; floor?: number; room_categories: { name: string } | null } | null
}

const ALLOWED_CHECK_IN_STATUSES = ['confirmed', 'pending_payment']
const RESET_SECONDS = 8
const HOLD_MS = 2000

/**
 * Self check-in kiosk. Same lookup and check-in calls as before; the
 * initial* props only exist so design previews can show each state.
 */
export function KioskClient({
  propertyName,
  initialPhase = 'idle',
  initialBooking = null,
  initialError = '',
}: {
  propertyName?: string
  initialPhase?: Phase
  initialBooking?: BookingResult | null
  initialError?: string
}) {
  const [ref, setRef]       = useState('')
  const [phase, setPhase]   = useState<Phase>(initialPhase)
  const [booking, setBooking] = useState<BookingResult | null>(initialBooking)
  const [errorMsg, setErrorMsg] = useState(initialError)
  const [fullscreen, setFullscreen] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(RESET_SECONDS)

  // Staff-only exit: revealed by a 2-second hold on the property name, hidden again after 10 s.
  const [staffExit, setStaffExit] = useState(false)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelHold = useCallback(() => {
    if (holdTimer.current) clearTimeout(holdTimer.current)
    holdTimer.current = null
  }, [])
  const startHold = useCallback(() => {
    cancelHold()
    holdTimer.current = setTimeout(() => setStaffExit(true), HOLD_MS)
  }, [cancelHold])
  useEffect(() => {
    if (!staffExit) return
    const t = setTimeout(() => setStaffExit(false), 10_000)
    return () => clearTimeout(t)
  }, [staffExit])
  useEffect(() => cancelHold, [cancelHold])
  const inputRef = useRef<HTMLInputElement>(null)
  // The staff app stays mounted behind the kiosk; make it inert so Tab and
  // screen readers stay inside the kiosk.
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!rootRef.current) return
    return inertOthers(rootRef.current, document.body)
  }, [])
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Auto-focus input when idle
  useEffect(() => {
    if (phase === 'idle') inputRef.current?.focus()
  }, [phase])

  const reset = useCallback(() => {
    setPhase('idle')
    setRef('')
    setBooking(null)
    setErrorMsg('')
  }, [])

  // Auto-reset after success/error, with a visible countdown
  useEffect(() => {
    if (phase === 'success' || phase === 'error') {
      setSecondsLeft(RESET_SECONDS)
      resetTimer.current = setTimeout(reset, RESET_SECONDS * 1000)
      const tick = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000)
      return () => {
        if (resetTimer.current) clearTimeout(resetTimer.current)
        clearInterval(tick)
      }
    }
  }, [phase, reset])

  // Leaving fullscreen with Esc should update the button
  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  async function lookup() {
    if (!ref.trim()) return
    setPhase('loading')
    try {
      const res = await fetch(`/api/kiosk/lookup?ref=${encodeURIComponent(ref.trim())}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Not found')
      setBooking(data)
      setPhase('found')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Booking not found')
      setPhase('error')
    }
  }

  async function checkIn() {
    if (!booking) return
    setPhase('confirming')
    try {
      const res = await fetch('/api/kiosk/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ booking_id: booking.id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Check-in failed')
      setPhase('success')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Check-in failed')
      setPhase('error')
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen()
      setFullscreen(true)
    } else {
      document.exitFullscreen()
      setFullscreen(false)
    }
  }

  const occ  = booking?.occupants
  const room = booking?.rooms
  const cat  = room?.room_categories
  const guestName = occ ? `${occ.first_name} ${occ.last_name}` : 'Guest'
  const roomLine = room
    ? [
        `Room ${room.room_number}`,
        room.block && !room.room_number.startsWith(room.block) ? `Block ${room.block}` : null,
        room.floor != null ? `Floor ${room.floor}` : null,
      ].filter(Boolean).join(' · ')
    : null
  const balance = booking ? booking.final_amount - booking.paid_amount : 0
  const step = phase === 'success' ? 4 : phase === 'found' || phase === 'confirming' || (phase === 'error' && booking) ? 2 : 1
  const notFound = /not found/i.test(errorMsg)

  return (
    // Always a full-window layer above the staff shell (its sidebar, header
    // and tab bar), so guests see only the kiosk. Full screen also hides the
    // browser's own bars.
    <div ref={rootRef} className="fixed inset-0 z-[55] flex flex-col overflow-y-auto bg-surface pb-[env(safe-area-inset-bottom)]">
      {/* ── Top bar ──────────────────────────────────────────────── */}
      <header className="flex items-center justify-between gap-4 border-b border-border-muted px-5 py-4 sm:px-8">
        {/* Staff only: press and hold the property name for 2 seconds to
            show "Leave kiosk". Guests see no way out of the kiosk. */}
        <div
          className="min-w-0 select-none [-webkit-touch-callout:none]"
          onPointerDown={startHold}
          onPointerUp={cancelHold}
          onPointerLeave={cancelHold}
          onPointerCancel={cancelHold}
          onContextMenu={(e) => e.preventDefault()}
        >
          <p className="line-clamp-2 font-display text-lg font-semibold leading-6 text-text-primary">{propertyName || 'Reception'}</p>
          <p className="text-[13px] text-text-tertiary">Self check-in</p>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <Clock />
          {phase !== 'idle' && (
            <>
              <Button variant="secondary" leadingIcon={<RotateCcw />} onClick={reset} className="max-sm:hidden">
                Start over
              </Button>
              <IconButton label="Start over" icon={<RotateCcw />} variant="secondary" size="lg" onClick={reset} className="sm:hidden" />
            </>
          )}
          <IconButton
            label={fullscreen ? 'Exit full screen' : 'Full screen'}
            icon={fullscreen ? <Minimize2 /> : <Maximize2 />}
            variant="secondary"
            className="max-sm:hidden"
            onClick={toggleFullscreen}
          />
          {staffExit && (
            <Button asChild variant="secondary" leadingIcon={<X />}>
              <Link href="/dashboard">Leave kiosk</Link>
            </Button>
          )}
        </div>
      </header>

      {/* ── Main ─────────────────────────────────────────────────── */}
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-xl">
          <Steps current={step} />

          {/* ── IDLE / LOADING — find the booking ─────────────── */}
          {(phase === 'idle' || phase === 'loading') && (
            <div>
              <h1 className="font-display text-4xl font-semibold tracking-[-0.025em] text-text-primary sm:text-5xl">Check in</h1>
              <p className="mt-3 text-lg text-text-secondary">Type the booking reference from your confirmation message.</p>
              <form onSubmit={(e) => { e.preventDefault(); lookup() }} className="mt-8 flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <label htmlFor="kiosk-ref" className="text-sm font-medium text-text-primary">Booking reference</label>
                  <input
                    id="kiosk-ref"
                    ref={inputRef}
                    value={ref}
                    onChange={(e) => setRef(e.target.value.toUpperCase())}
                    placeholder="Booking ref"
                    aria-describedby="kiosk-ref-hint"
                    disabled={phase === 'loading'}
                    className="h-16 w-full rounded-lg border border-border-input bg-surface px-5 text-2xl font-medium uppercase tracking-[0.06em] text-text-primary transition-colors placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-text-placeholder hover:border-border-strong focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15 disabled:opacity-60"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                  />
                  <p id="kiosk-ref-hint" className="text-sm text-text-tertiary">Your booking reference, e.g. AC-1040</p>
                </div>
                <Button type="submit" size="xl" block loading={phase === 'loading'} disabled={!ref.trim()}>
                  Find my booking
                </Button>
              </form>
            </div>
          )}

          {/* ── FOUND / CONFIRMING — check the details ─────────── */}
          {(phase === 'found' || phase === 'confirming') && booking && (
            <div>
              <div className="flex items-center gap-4">
                <Avatar name={guestName} src={occ?.photo_url} size="xl" />
                <div className="min-w-0">
                  <p className="text-lg text-text-secondary">Welcome,</p>
                  <h1 className="truncate font-display text-3xl font-semibold tracking-[-0.02em] text-text-primary sm:text-4xl">{guestName}</h1>
                </div>
              </div>
              <p className="mt-4 text-text-secondary">Check these details, then confirm.</p>

              <dl className="mt-6 divide-y divide-border-muted rounded-lg border border-border">
                <KioskRow label="Room">
                  {roomLine ?? 'Assigned at reception'}
                  {cat && <span className="block text-sm font-normal text-text-tertiary">{cat.name}</span>}
                </KioskRow>
                <KioskRow label="Staying">
                  {/* Each date stays whole; a narrow screen breaks only at "to". */}
                  <span className="whitespace-nowrap">{formatDate(booking.check_in_date, 'weekday')}</span> to{' '}
                  <span className="whitespace-nowrap">{formatDate(booking.check_out_date, 'weekday')}</span>
                </KioskRow>
                <KioskRow label="Balance">
                  {balance > 0 ? (
                    <span className="text-danger"><Money value={balance} /><span className="block text-sm font-normal text-text-tertiary">Pay at reception</span></span>
                  ) : (
                    <span className="text-success">Fully paid</span>
                  )}
                </KioskRow>
                <KioskRow label="Reference">
                  <span className="font-mono text-base">{booking.booking_ref}</span>
                </KioskRow>
              </dl>

              <div className="mt-6 flex flex-col gap-3">
                {ALLOWED_CHECK_IN_STATUSES.includes(booking.status) ? (
                  <Button size="xl" block loading={phase === 'confirming'} leadingIcon={<CheckCircle2 />} onClick={checkIn}>
                    Confirm check-in
                  </Button>
                ) : (
                  <Alert tone="warning" title="This booking can’t be checked in here">
                    Its status is <StatusBadge status={booking.status} className="mx-0.5 align-middle" />. Please ask at reception.
                  </Alert>
                )}
                <Button size="lg" variant="ghost" block onClick={reset} disabled={phase === 'confirming'}>
                  This isn’t me
                </Button>
              </div>
            </div>
          )}

          {/* ── SUCCESS ─────────────────────────────────────────── */}
          {phase === 'success' && booking && (
            <div className="text-center">
              <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-success-subtle text-success">
                <CheckCircle2 className="size-10" aria-hidden="true" />
              </span>
              <h1 className="mt-6 font-display text-4xl font-semibold tracking-[-0.025em] text-text-primary">You’re checked in</h1>
              <p className="mt-2 text-lg text-text-secondary">Enjoy your stay, {occ?.first_name ?? 'guest'}.</p>
              {roomLine && (
                <p className="mx-auto mt-6 w-fit rounded-lg border border-border bg-surface-raised px-6 py-4 text-2xl font-semibold text-text-primary">
                  {roomLine}
                </p>
              )}
              {balance > 0 && (
                <p className="mt-4 text-text-secondary">Please pay the balance of <Money value={balance} className="font-medium text-text-primary" /> at reception.</p>
              )}
              <ResetCountdown seconds={secondsLeft} onDone={reset} doneLabel="Done" />
            </div>
          )}

          {/* ── ERROR ───────────────────────────────────────────── */}
          {phase === 'error' && (
            <div className="text-center">
              <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-danger-subtle text-danger">
                {notFound ? <SearchX className="size-10" aria-hidden="true" /> : <TriangleAlert className="size-10" aria-hidden="true" />}
              </span>
              <h1 className="mt-6 font-display text-3xl font-semibold tracking-[-0.02em] text-text-primary sm:text-4xl">
                {notFound ? 'We couldn’t find that booking' : 'Check-in didn’t go through'}
              </h1>
              <p className="mx-auto mt-3 max-w-md text-lg text-text-secondary">
                {notFound
                  ? 'Check the reference in your confirmation message and try again.'
                  : `${errorMsg}. Please try again or ask at reception.`}
              </p>
              <ResetCountdown seconds={secondsLeft} onDone={reset} doneLabel="Try again" />
            </div>
          )}

          <p className="mt-10 text-center text-sm text-text-tertiary">Need help? Ask at reception.</p>
        </div>
      </main>
    </div>
  )
}

function Clock() {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    setNow(new Date())
    const t = setInterval(() => setNow(new Date()), 15_000)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="hidden text-right sm:block" aria-live="off">
      <p className="num text-lg font-semibold leading-6 text-text-primary">{now ? formatTime(now) : '\u00a0'}</p>
      <p className="text-[13px] text-text-tertiary">{now ? formatDate(now, 'weekday') : '\u00a0'}</p>
    </div>
  )
}

function Steps({ current }: { current: number }) {
  const steps = ['Find booking', 'Check details', 'Done']
  return (
    <ol className="mb-8 grid grid-cols-3 gap-2 sm:gap-3" aria-label="Check-in steps">
      {steps.map((s, i) => {
        const n = i + 1
        const state = n < current ? 'done' : n === current ? 'current' : 'todo'
        return (
          <li key={s} className="flex min-w-0 flex-col gap-2" aria-current={state === 'current' ? 'step' : undefined}>
            <span className={cn('h-1 rounded-full', state === 'todo' ? 'bg-border' : 'bg-brand')} aria-hidden="true" />
            <span className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <span
                className={cn(
                  'num flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold sm:size-6 sm:text-xs',
                  state === 'current' && 'bg-brand text-brand-fg',
                  state === 'done' && 'bg-brand-subtle text-brand-text',
                  state === 'todo' && 'bg-surface-sunken text-text-tertiary',
                )}
              >
                {state === 'done' ? <Check className="size-3 sm:size-3.5" strokeWidth={3} aria-hidden="true" /> : n}
              </span>
              <span className={cn('min-w-0 text-[13px] leading-4 sm:text-sm', state === 'current' ? 'font-medium text-text-primary' : 'text-text-tertiary')}>
                {s}
                {state === 'done' && <span className="sr-only"> (done)</span>}
              </span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function KioskRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 py-4">
      <dt className="shrink-0 text-base text-text-tertiary">{label}</dt>
      <dd className="text-right text-lg font-medium text-text-primary">{children}</dd>
    </div>
  )
}

function ResetCountdown({ seconds, onDone, doneLabel }: { seconds: number; onDone: () => void; doneLabel: string }) {
  return (
    <div className="mx-auto mt-10 flex max-w-sm flex-col gap-4">
      <Button size="xl" block onClick={onDone}>{doneLabel}</Button>
      <div className="flex flex-col gap-2">
        <Progress value={seconds} max={RESET_SECONDS} size="sm" label={<span className="sr-only">Time until the screen resets</span>} />
        <p className="text-sm text-text-tertiary" aria-live="polite">
          Starting over in <span className="num">{seconds}</span> second{seconds === 1 ? '' : 's'}
        </p>
      </div>
    </div>
  )
}
