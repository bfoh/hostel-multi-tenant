'use client'

import { useState, useEffect } from 'react'
import { AlertTriangle, Clock, Info } from 'lucide-react'
import { formatMoney, formatTime } from '@/lib/format'
import { WalkinPaymentActions } from './payment-actions'
import { VisitPriceCard, VisitSection, VisitorFields, VisitError, OptionCard, durationLabel, visitorReason } from './visit-ui'

interface Court {
  id:          string
  name:        string
  hourly_rate: number   // pesewas
}

interface Props {
  slug:        string
  pointId:     string
  pointName:   string
  courts:      Court[]
  minMinutes:  number
}

interface Conflict {
  id:            string
  ends_at:       string
  customer_name: string | null
}

const ghs = (p: number) => formatMoney(p)

const DURATION_OPTIONS = [60, 90, 120, 150, 180]

export function SportsFlow({
  slug, pointId, courts, minMinutes,
}: Props) {
  const [courtId, setCourtId]     = useState<string>(courts[0]?.id ?? '')
  const [minutes, setMinutes]     = useState<number>(Math.max(minMinutes, 60))
  const [firstName, setFirstName] = useState('')
  const [lastName,  setLastName]  = useState('')
  const [phone,     setPhone]     = useState('')
  const [email,     setEmail]     = useState('')
  const [loading,   setLoading]   = useState(false)
  const [error,     setError]     = useState<string | null>(null)
  const [conflicts, setConflicts] = useState<Conflict[]>([])
  const [checking,  setChecking]  = useState(false)
  // The soft "is the court free?" check didn't answer in time.
  const [checkFailed, setCheckFailed] = useState(false)
  const [override,  setOverride]  = useState(false)
  const [method,    setMethod]    = useState<'online' | 'cash_at_pickup'>('online')

  const court = courts.find((c) => c.id === courtId)

  // Hourly rate billed by the half-hour
  const halfHours = Math.ceil(minutes / 30)
  const amount = court ? Math.round((court.hourly_rate / 2) * halfHours) : 0

  const validVisitor =
    firstName.trim().length > 0 &&
    lastName.trim().length > 0 &&
    phone.trim().length >= 9

  const valid = validVisitor && !!court && amount > 0

  // Soft conflict check whenever court or duration changes
  useEffect(() => {
    if (!courtId || !minutes) {
      setConflicts([])
      setOverride(false)
      return
    }
    let abort = false
    setChecking(true)
    setCheckFailed(false)
    // A slow answer shouldn't leave "Checking…" up forever: after 8 s say
    // we couldn't check (the booking itself isn't affected).
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => ctrl.abort(), 8000)
    fetch(`/api/public/${slug}/rp/${pointId}/sports/check?court_id=${encodeURIComponent(courtId)}&duration_minutes=${minutes}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((data) => {
        if (abort) return
        setConflicts(Array.isArray(data?.conflicts) ? data.conflicts : [])
        setOverride(false)
      })
      .catch(() => {
        if (!abort) { setConflicts([]); setCheckFailed(true) }
      })
      .finally(() => { window.clearTimeout(timer); if (!abort) setChecking(false) })
    return () => { abort = true; ctrl.abort(); window.clearTimeout(timer) }
  }, [courtId, minutes, slug, pointId])

  const hasConflict = conflicts.length > 0
  const canSubmit   = valid && (!hasConflict || override)

  async function pay() {
    if (!canSubmit || loading) return
    setLoading(true); setError(null)
    try {
      const res = await fetch(`/api/public/${slug}/rp/${pointId}/visit`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          first_name:     firstName.trim(),
          last_name:      lastName.trim(),
          phone:          phone.trim(),
          email:          email.trim() || null,
          payment_method: method,
          input: {
            court_id:        courtId,
            duration_minutes: minutes,
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Could not start payment.')
        return
      }
      window.location.href = data.authorization_url
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const durations = DURATION_OPTIONS.filter((m) => m >= minMinutes)

  return (
    <div className="space-y-4">
      <VisitPriceCard
        label={court ? court.name : 'Court hire'}
        price={court ? ghs(court.hourly_rate) : '—'}
        unit="hour"
        facts={['Your time starts as soon as you book', `Minimum ${durationLabel(minMinutes)}, charged by the half hour`]}
      />

      <VisitSection title="Court">
        <div role="radiogroup" aria-label="Court" className="grid gap-2.5 sm:grid-cols-2">
          {courts.map((c) => (
            <OptionCard
              key={c.id}
              selected={c.id === courtId}
              onSelect={() => setCourtId(c.id)}
              title={c.name}
              detail={`${ghs(c.hourly_rate)} per hour`}
            />
          ))}
        </div>
      </VisitSection>

      <VisitSection title="How long will you play?" description="Courts are booked from now: your time starts as soon as you book.">
        <div role="radiogroup" aria-label="Duration" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {durations.map((m) => (
            <OptionCard
              key={m}
              selected={m === minutes}
              onSelect={() => setMinutes(m)}
              title={durationLabel(m)}
            />
          ))}
        </div>

        {hasConflict && (
          <div role="alert" className="mt-4 rounded-2xl bg-bd-peach-100 p-4 text-bd-ink">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-bd-peach-700" aria-hidden="true" />
              <div className="flex-1 text-[14px] leading-relaxed">
                <p className="text-[15px] font-semibold">This court may be in use now</p>
                <ul className="mt-1.5 space-y-1">
                  {conflicts.map((c) => (
                    <li key={c.id} className="flex items-center gap-1.5">
                      <Clock className="h-4 w-4 shrink-0 text-bd-slate" aria-hidden="true" />
                      {c.customer_name ?? 'Another guest'}, until {formatTime(c.ends_at)}
                    </li>
                  ))}
                </ul>
                <p className="mt-2">Check with the attendant before you book the same time.</p>
              </div>
            </div>
            <label className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-3 pl-8 text-[15px] font-medium">
              <input
                type="checkbox"
                checked={override}
                onChange={(e) => setOverride(e.target.checked)}
                className="h-5 w-5 rounded accent-[rgb(var(--prop))]"
              />
              I&apos;ve checked with the attendant
            </label>
          </div>
        )}

        {checking && (
          <div className="mt-4 flex items-center gap-3" aria-live="polite">
            <span className="bd-skeleton h-4 w-4 rounded-full" aria-hidden="true" />
            <span className="bd-skeleton h-3.5 w-48 rounded-full" aria-hidden="true" />
            <span className="sr-only">Checking the court is free</span>
          </div>
        )}
        {!checking && checkFailed && (
          <p className="mt-3 flex items-start gap-2 text-[14px] leading-snug text-bd-slate" aria-live="polite">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            We couldn&apos;t check the court just now. Ask the attendant if it&apos;s free before you book.
          </p>
        )}
      </VisitSection>

      <VisitorFields
        firstName={firstName} setFirstName={setFirstName}
        lastName={lastName} setLastName={setLastName}
        phone={phone} setPhone={setPhone}
        email={email} setEmail={setEmail}
      />

      {error && <VisitError>{error}</VisitError>}

      <WalkinPaymentActions
        amount={amount}
        loading={loading}
        disabled={!canSubmit}
        method={method}
        onMethodChange={setMethod}
        onSubmit={pay}
        cashLabel="Pay cash at the court"
        blockedReason={
          hasConflict && !override
            ? 'Check with the attendant, then tick the box above to continue.'
            : visitorReason(firstName, lastName, phone)
        }
      />
    </div>
  )
}
