'use client'

import { stayIsOver } from '@/lib/bookings/stay-over'
import { useEffect, useState } from 'react'
import {
  Search, BedDouble, Calendar, CreditCard,
  CheckCircle2, Clock, XCircle, Phone, Download,
  Wrench, AlertCircle, Loader2, Plus, Bell, Star, MapPin, Pin, ArrowUpRight, MessageCircle,
} from 'lucide-react'
import { PropertyShell } from '@/components/public/property-shell'
import { formatMoney, formatDate as fmtDate, formatDateRange } from '@/lib/format'
import { GUEST_MAINTENANCE_CATEGORIES, MAINTENANCE_CATEGORY_LABEL } from '@/lib/maintenance/categories'
import { DocumentLink } from '@/components/documents/document-link'

interface Tenant {
  slug:       string
  name:       string
  logoUrl:    string | null
  brandColor: string | null
  phone:      string | null
}

interface BookingResult {
  id:             string
  /** Signed invoice address (works without signing in). */
  invoiceUrl?:    string
  booking_ref:    string
  status:         string
  payment_status: string
  check_in_date:  string
  check_out_date: string
  final_amount:   number
  paid_amount:    number
  semester:       string | null
  academic_year:  string | null
  notes:          string | null
  created_at:     string
  room:           { room_number: string; block: string | null; floor: number | null; category: { name: string; type: string } | { name: string; type: string }[] | null } | { room_number: string; block: string | null; floor: number | null; category: { name: string; type: string } | { name: string; type: string }[] | null }[] | null
  occupant:       { first_name: string; last_name: string; phone: string; email: string | null; institution: string | null; student_id: string | null } | { first_name: string; last_name: string; phone: string; email: string | null; institution: string | null; student_id: string | null }[] | null
  booking_payments: { id: string; amount: number; method: string; reference: string | null; status: string; paid_at: string | null }[]
}

/* Booking and payment states: colour carries the meaning, the label and
   icon carry it too (never colour alone). */
const STATUS_CONFIG: Record<string, { label: string; icon: React.ReactNode; tone: Tone }> = {
  pending_payment: { label: 'Waiting for payment', icon: <Clock className="h-4 w-4" />,        tone: 'warn' },
  confirmed:       { label: 'Confirmed',           icon: <CheckCircle2 className="h-4 w-4" />, tone: 'ok' },
  checked_in:      { label: 'Checked in',          icon: <BedDouble className="h-4 w-4" />,    tone: 'ok' },
  checked_out:     { label: 'Checked out',         icon: <CheckCircle2 className="h-4 w-4" />, tone: 'neutral' },
  cancelled:       { label: 'Cancelled',           icon: <XCircle className="h-4 w-4" />,      tone: 'bad' },
  no_show:         { label: 'No show',             icon: <XCircle className="h-4 w-4" />,      tone: 'bad' },
}

const PAYMENT_STATUS: Record<string, { label: string; tone: Tone }> = {
  unpaid:   { label: 'Waiting for payment', tone: 'warn' },
  partial:  { label: 'Part paid',    tone: 'warn' },
  paid:     { label: 'Paid in full', tone: 'ok' },
  refunded: { label: 'Refunded',     tone: 'neutral' },
}

type Tone = 'ok' | 'warn' | 'bad' | 'neutral'
const TONE: Record<Tone, string> = {
  ok:      'bg-[#E7F4EC] text-bd-success',
  warn:    'bg-bd-peach-100 text-bd-peach-700',
  bad:     'bg-[#FDECEC] text-bd-danger',
  neutral: 'bg-bd-lilac text-bd-slate',
}

const METHOD_LABELS: Record<string, string> = {
  momo_mtn:        'MTN MoMo',
  momo_vodafone:   'Vodafone Cash',
  momo_airteltigo: 'AirtelTigo Money',
  cash:            'Cash',
  bank_transfer:   'Bank Transfer',
  card:            'Card',
  cheque:          'Cheque',
}

const formatGHS = (pesewas: number) => formatMoney(pesewas)
const formatDate = (d: string) => fmtDate(d)

const inputCls = 'bd-input focus:ring-prop'
const selectCls = 'bd-select focus:ring-prop'
const cardCls = 'rounded-[20px] bg-white ring-1 ring-bd-ink/[0.08]'

const MAINT_CATEGORIES = GUEST_MAINTENANCE_CATEGORIES.map((value) => ({
  value, label: MAINTENANCE_CATEGORY_LABEL[value],
}))

interface OccupantPortalProps {
  tenant:      Tenant
  payStatus?:  'success' | 'failed' | 'error'
  /** Pre-filled from a one-tap review link (?reviewToken=) so the guest
   *  doesn't retype their booking ref/phone — see the portal page's
   *  server-side token resolution. */
  initialRef?:   string
  initialPhone?: string
  initialTab?:   'booking' | 'maintenance' | 'notices' | 'feedback' | 'guide'
}

export function OccupantPortal({ tenant, payStatus, initialRef, initialPhone, initialTab }: OccupantPortalProps) {
  const [ref,     setRef]     = useState(initialRef ?? '')
  const [phone,   setPhone]   = useState(initialPhone ?? '')
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState<string | null>(null)
  const [result,  setResult]  = useState<BookingResult | null>(null)
  const [activeTab, setActiveTab] = useState<'booking' | 'maintenance' | 'notices' | 'feedback' | 'guide'>(initialTab ?? 'booking')
  const [notices, setNotices]     = useState<{ id: string; title: string; body: string; category: string; is_pinned: boolean; published_at: string }[] | null>(null)
  const [noticesLoading, setNoticesLoading] = useState(false)
  const [localGuide, setLocalGuide] = useState<{ id: string; category: string; name: string; note: string | null; distance: string | null; link: string | null }[] | null>(null)
  const [localGuideLoading, setLocalGuideLoading] = useState(false)

  // Pay-now state
  const [payAmount,   setPayAmount]   = useState('')
  const [payLoading,  setPayLoading]  = useState(false)
  const [payError,    setPayError]    = useState<string | null>(null)

  async function startPayment(e: React.FormEvent) {
    e.preventDefault()
    setPayLoading(true); setPayError(null)
    try {
      const res = await fetch(`/api/public/${tenant.slug}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          booking_ref: ref.trim(),
          phone:       phone.trim(),
          amount:      Math.round(parseFloat(payAmount) * 100),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Payment init failed')
      window.location.href = data.authorization_url
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setPayLoading(false)
    }
  }

  // Feedback state
  const [fbRating,     setFbRating]     = useState(5)
  const [fbClean,      setFbClean]      = useState(5)
  const [fbStaff,      setFbStaff]      = useState(5)
  const [fbValue,      setFbValue]      = useState(5)
  const [fbRecommend,  setFbRecommend]  = useState(true)
  const [fbComments,   setFbComments]   = useState('')
  const [fbSending,    setFbSending]    = useState(false)
  const [fbSuccess,    setFbSuccess]    = useState(false)
  const [fbError,      setFbError]      = useState<string | null>(null)

  async function submitFeedback(e: React.FormEvent) {
    e.preventDefault()
    setFbSending(true); setFbError(null)
    try {
      const res = await fetch(`/api/public/${tenant.slug}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          booking_ref:        ref.trim(),
          phone:              phone.trim(),
          overall_rating:     fbRating,
          cleanliness_rating: fbClean,
          staff_rating:       fbStaff,
          value_rating:       fbValue,
          would_recommend:    fbRecommend,
          comments:           fbComments || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setFbSuccess(true)
    } catch (err) {
      setFbError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setFbSending(false)
    }
  }

  async function loadNotices() {
    if (notices !== null) return
    setNoticesLoading(true)
    try {
      const res = await fetch(`/api/public/${tenant.slug}/notices`)
      if (res.ok) setNotices(await res.json())
    } finally {
      setNoticesLoading(false)
    }
  }

  async function loadLocalGuide() {
    if (localGuide !== null) return
    setLocalGuideLoading(true)
    try {
      const res = await fetch(`/api/public/${tenant.slug}/local-guide`)
      if (res.ok) setLocalGuide(await res.json())
    } finally {
      setLocalGuideLoading(false)
    }
  }

  // Maintenance form state
  const [mTitle,    setMTitle]    = useState('')
  const [mCat,      setMCat]      = useState(GUEST_MAINTENANCE_CATEGORIES[0])
  const [mPriority, setMPriority] = useState('medium')
  const [mDesc,     setMDesc]     = useState('')
  const [mSending,  setMSending]  = useState(false)
  const [mError,    setMError]    = useState<string | null>(null)
  const [mSuccess,  setMSuccess]  = useState(false)

  async function submitMaintenance(e: React.FormEvent) {
    e.preventDefault()
    setMSending(true)
    setMError(null)
    setMSuccess(false)
    try {
      const res = await fetch(`/api/public/${tenant.slug}/maintenance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          booking_ref: ref.trim(),
          phone: phone.trim(),
          title: mTitle,
          category: mCat,
          priority: mPriority,
          description: mDesc || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setMSuccess(true)
      setMTitle('')
      setMDesc('')
    } catch (err) {
      setMError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setMSending(false)
    }
  }

  async function lookup(e?: React.FormEvent, refOverride?: string, phoneOverride?: string) {
    e?.preventDefault()
    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const res = await fetch(`/api/public/${tenant.slug}/portal`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ booking_ref: (refOverride ?? ref).trim(), phone: (phoneOverride ?? phone).trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Lookup failed')
      setResult(data.booking)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lookup failed')
    } finally {
      setLoading(false)
    }
  }

  // Auto-run the lookup once when arriving via a pre-filled review link.
  useEffect(() => {
    if (initialRef && initialPhone) lookup(undefined, initialRef, initialPhone)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const room     = result ? (Array.isArray(result.room)     ? result.room[0]     : result.room)     : null
  const occupant = result ? (Array.isArray(result.occupant) ? result.occupant[0] : result.occupant) : null
  const cat      = room   ? (Array.isArray(room.category)   ? room.category[0]   : room.category)   : null
  const payments = result?.booking_payments ?? []
  const balance  = result ? result.final_amount - result.paid_amount : 0

  const statusCfg  = result ? (STATUS_CONFIG[result.status]           ?? null) : null
  const paymentCfg = result ? (PAYMENT_STATUS[result.payment_status]  ?? null) : null

  const tabs = ([
    { id: 'booking',     icon: BedDouble, label: 'My booking' },
    { id: 'maintenance', icon: Wrench,    label: 'Requests' },
    { id: 'guide',       icon: MapPin,    label: 'Local guide' },
    { id: 'notices',     icon: Bell,      label: 'Notices' },
    { id: 'feedback',    icon: Star,      label: 'Rate your stay' },
  ] as const).filter((t) => t.id !== 'feedback' || stayIsOver(result?.status, result?.check_out_date))

  return (
    <PropertyShell
      tenant={{ name: tenant.name, logo_url: tenant.logoUrl, primary_color: tenant.brandColor }}
      title="My booking"
      width="wide"
    >
      <div className="space-y-5">
        {/* Paystack return banner */}
        {payStatus === 'success' && (
          <div role="status" className="flex items-start gap-3 rounded-2xl bg-[#E7F4EC] px-5 py-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-bd-success" aria-hidden="true" />
            <div>
              <p className="text-[15px] font-semibold text-bd-ink">Payment received</p>
              <p className="text-[14px] text-bd-slate">Look up your booking below to see your new balance.</p>
            </div>
          </div>
        )}
        {(payStatus === 'failed' || payStatus === 'error') && (
          <div role="alert" className="flex items-start gap-3 rounded-2xl bg-[#FDECEC] px-5 py-4">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-bd-danger" aria-hidden="true" />
            <p className="text-[15px] text-bd-ink">The payment didn&apos;t go through. Please try again.</p>
          </div>
        )}

        {/* Lookup form */}
        {!result && (
          <section className={`${cardCls} p-5 sm:p-7`}>
            <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-bd-ink">Find your booking</h2>
            <p className="mt-1 text-[15px] leading-relaxed text-bd-slate">
              Enter your booking reference and the phone number you booked with. Your reference is in your confirmation message.
            </p>

            <form onSubmit={lookup} className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-[14px] font-medium text-bd-ink">Booking reference</span>
                <input
                  value={ref}
                  onChange={e => setRef(e.target.value.toUpperCase())}
                  placeholder="e.g. ACA-2026-104218"
                  required
                  autoCapitalize="characters"
                  spellCheck={false}
                  className={`${inputCls} font-mono tracking-wide`}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[14px] font-medium text-bd-ink">Phone number</span>
                <input
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="e.g. 024 400 0000"
                  required
                  className={inputCls}
                />
              </label>

              {error && (
                <p role="alert" className="flex items-start gap-2.5 rounded-2xl bg-[#FDECEC] p-4 text-[15px] text-bd-danger">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{error}
                </p>
              )}

              <button type="submit" disabled={loading} className="prop-btn prop-ring w-full">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
                {loading ? 'Looking it up…' : 'Find my booking'}
              </button>
            </form>
          </section>
        )}

        {/* Result */}
        {result && (
          <div className="space-y-5">
            {/* Summary */}
            <section className={`${cardCls} p-5 sm:p-6`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-bd-slate">Booking</p>
                  <p className="ref-number font-mono text-[24px] font-bold tracking-wide text-bd-ink">{result.booking_ref}</p>
                  {occupant && (
                    <p className="mt-0.5 text-[15px] text-bd-slate">{occupant.first_name} {occupant.last_name}</p>
                  )}
                </div>
                <span className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold ${TONE[statusCfg?.tone ?? 'neutral']}`}>
                  <span aria-hidden="true">{statusCfg?.icon}</span>
                  {statusCfg?.label ?? result.status}
                </span>
              </div>
              <dl className="mt-5 grid gap-4 border-t border-bd-ink/[0.07] pt-4 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-prop-soft text-prop-text" aria-hidden="true">
                    <BedDouble className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-[13px] text-bd-slate">Room</dt>
                    <dd className="text-[15px] font-medium text-bd-ink">
                      {room ? (
                        <>
                          Room {room.room_number}
                          {room.block ? `, Block ${room.block}` : ''}
                          {room.floor != null ? `, Floor ${room.floor}` : ''}
                        </>
                      ) : 'Not given yet'}
                    </dd>
                    {cat && <dd className="text-[14px] capitalize text-bd-slate">{cat.name} · {cat.type}</dd>}
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-prop-soft text-prop-text" aria-hidden="true">
                    <Calendar className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-[13px] text-bd-slate">Stay</dt>
                    <dd className="text-[15px] font-medium text-bd-ink">{formatDateRange(result.check_in_date, result.check_out_date)}</dd>
                    {result.semester && (
                      <dd className="text-[14px] text-bd-slate">
                        {result.semester}{result.academic_year ? ` · ${result.academic_year}` : ''}
                      </dd>
                    )}
                  </div>
                </div>
              </dl>
            </section>

            {/* Tab bar */}
            <nav aria-label="Booking sections" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
              <div className="inline-flex min-w-full gap-1 rounded-full bg-white p-1 ring-1 ring-bd-ink/[0.08]">
                {tabs.map((tab) => {
                  const on = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setActiveTab(tab.id as any)
                        if (tab.id === 'notices') loadNotices()
                        if (tab.id === 'guide') loadLocalGuide()
                      }}
                      className={`prop-ring flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold transition-colors ${
                        on ? 'prop-chip-on' : 'text-bd-slate hover:bg-bd-lilac-50 hover:text-bd-ink'
                      }`}
                    >
                      <tab.icon className="h-4 w-4" aria-hidden="true" />
                      {tab.label}
                    </button>
                  )
                })}
              </div>
            </nav>

            {/* My booking: money, history, invoice */}
            {activeTab === 'booking' && (
              <>
                <section className={`${cardCls} divide-y divide-bd-ink/[0.07]`}>
                  <div className="p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">Payment</h3>
                      <span className={`inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold ${TONE[paymentCfg?.tone ?? 'neutral']}`}>
                        {paymentCfg?.label ?? result.payment_status}
                      </span>
                    </div>
                    <dl className="mt-4 space-y-2 text-[15px]">
                      <div className="flex justify-between gap-4">
                        <dt className="text-bd-slate">Total</dt>
                        <dd className="bd-num text-bd-ink">{formatGHS(result.final_amount)}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-bd-slate">Paid</dt>
                        <dd className="bd-num text-bd-ink">{formatGHS(result.paid_amount)}</dd>
                      </div>
                      {balance > 0 && (
                        <div className="flex items-baseline justify-between gap-4 border-t border-bd-ink/10 pt-3">
                          <dt className="font-semibold text-bd-ink">Balance to pay</dt>
                          <dd className="bd-num font-display text-[22px] font-bold text-bd-danger">{formatGHS(balance)}</dd>
                        </div>
                      )}
                    </dl>

                    {/* Pay online */}
                    {balance > 0 && (
                      <form onSubmit={startPayment} className="mt-5 rounded-2xl bg-bd-lilac-50 p-4 ring-1 ring-bd-ink/[0.06]">
                        <label className="block">
                          <span className="mb-1.5 block text-[14px] font-medium text-bd-ink">Amount to pay now</span>
                          <div className="relative">
                            <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-[16px] text-bd-slate">GH₵</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.01"
                              min="1"
                              max={(balance / 100).toFixed(2)}
                              value={payAmount}
                              onChange={(e) => setPayAmount(e.target.value)}
                              placeholder={(balance / 100).toFixed(2)}
                              required
                              className={`${inputCls} bd-num pl-14`}
                            />
                          </div>
                        </label>
                        <button type="submit" disabled={payLoading} className="prop-btn prop-ring mt-3 w-full">
                          {payLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CreditCard className="h-4 w-4" aria-hidden="true" />}
                          {payLoading ? 'Opening payment…' : 'Pay online'}
                        </button>
                        <p className="mt-2 text-center text-[13px] text-bd-slate">Mobile Money, card or bank transfer, through Paystack.</p>
                        {payError && (
                          <p role="alert" className="mt-2 flex items-center gap-1.5 text-[14px] text-bd-danger">
                            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />{payError}
                          </p>
                        )}
                      </form>
                    )}
                  </div>

                  {payments.length > 0 && (
                    <div className="p-5 sm:p-6">
                      <h3 className="font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">Payment history</h3>
                      <ul className="mt-3 divide-y divide-bd-ink/[0.07]">
                        {payments.map(p => (
                          <li key={p.id} className="flex items-center justify-between gap-4 py-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-bd-lilac text-bd-slate" aria-hidden="true">
                                <CreditCard className="h-4 w-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-[15px] font-medium text-bd-ink">{METHOD_LABELS[p.method] ?? p.method}</p>
                                <p className="truncate text-[13px] text-bd-slate">
                                  {p.paid_at ? formatDate(p.paid_at) : 'Pending'}
                                  {p.reference && <span className="font-mono"> · {p.reference}</span>}
                                </p>
                              </div>
                            </div>
                            <p className="bd-num shrink-0 text-[15px] font-medium text-bd-ink">{formatGHS(p.amount)}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Download invoice */}
                  <div className="p-5 sm:p-6">
                    <DocumentLink
                      href={result.invoiceUrl ?? `/api/invoices/${result.id}/pdf`}
                      className="bd-btn-secondary prop-ring w-full"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Download invoice (PDF)
                    </DocumentLink>
                  </div>
                </section>

                {/* Contact the property */}
                {tenant.phone && balance > 0 && (
                  <section className={`${cardCls} flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6`}>
                    <p className="flex-1 text-[15px] leading-relaxed text-bd-slate">
                      Want to pay another way, or have a question? Message {tenant.name} directly.
                    </p>
                    <a
                      href={`https://wa.me/${tenant.phone.replace(/\D/g, '').replace(/^0/, '233')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bd-btn-secondary prop-ring shrink-0"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      WhatsApp {tenant.phone}
                    </a>
                  </section>
                )}
              </>
            )}

            {/* Maintenance request form */}
            {activeTab === 'maintenance' && (
              <section className={`${cardCls} p-5 sm:p-6`}>
                <h3 className="font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">Ask for something or report a problem</h3>
                <p className="mt-0.5 text-[14px] text-bd-slate">The staff see it straight away.</p>

                {mSuccess && (
                  <div role="status" className="mt-4 flex items-center gap-2.5 rounded-2xl bg-[#E7F4EC] px-4 py-3 text-[15px] text-bd-ink">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-bd-success" aria-hidden="true" />
                    Request sent. Staff will look at it soon.
                  </div>
                )}

                <form onSubmit={submitMaintenance} className="mt-5 space-y-4">
                  <label className="block">
                    <span className="mb-1.5 block text-[14px] font-medium text-bd-ink">What&apos;s it about?</span>
                    <input
                      value={mTitle}
                      onChange={(e) => setMTitle(e.target.value)}
                      required
                      placeholder="e.g. the tap is leaking"
                      className={inputCls}
                    />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1.5 block text-[14px] font-medium text-bd-ink">Category</span>
                      <select
                        value={mCat}
                        onChange={(e) => setMCat(e.target.value as typeof mCat)}
                        className={selectCls}
                      >
                        {MAINT_CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-[14px] font-medium text-bd-ink">How urgent?</span>
                      <select
                        value={mPriority}
                        onChange={(e) => setMPriority(e.target.value)}
                        className={selectCls}
                      >
                        <option value="low">Low</option>
                        <option value="medium">Normal</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                      </select>
                    </label>
                  </div>
                  <label className="block">
                    <span className="mb-1.5 block text-[14px] font-medium text-bd-ink">
                      Details <span className="font-normal text-bd-slate">(optional)</span>
                    </span>
                    <textarea
                      value={mDesc}
                      onChange={(e) => setMDesc(e.target.value)}
                      rows={3}
                      placeholder="Where is it, and what's happening?"
                      className={`${inputCls} resize-none`}
                    />
                  </label>
                  {mError && (
                    <p role="alert" className="flex items-center gap-2.5 rounded-2xl bg-[#FDECEC] p-4 text-[15px] text-bd-danger">
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />{mError}
                    </p>
                  )}
                  <button type="submit" disabled={mSending} className="prop-btn prop-ring w-full">
                    {mSending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                    {mSending ? 'Sending…' : 'Send request'}
                  </button>
                </form>
              </section>
            )}

            {/* Local Guide tab */}
            {activeTab === 'guide' && (
              <section className={`${cardCls} p-5 sm:p-6`}>
                <h3 className="font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">Local guide</h3>
                <p className="mt-0.5 text-[14px] text-bd-slate">Places nearby, picked by {tenant.name}.</p>
                {localGuideLoading && (
                  <div className="mt-4 space-y-3" aria-label="Loading">
                    {[0, 1, 2].map((k) => <div key={k} className="bd-skeleton h-20" />)}
                  </div>
                )}
                {!localGuideLoading && (localGuide === null || localGuide.length === 0) && (
                  <p className="mt-4 rounded-2xl bg-bd-lilac-50 py-8 text-center text-[15px] text-bd-slate">Nothing here yet. Check back soon.</p>
                )}
                {!localGuideLoading && localGuide && localGuide.length > 0 && (
                  <ul className="mt-4 divide-y divide-bd-ink/[0.07]">
                    {localGuide.map((entry) => (
                      <li key={entry.id} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[16px] font-semibold text-bd-ink">{entry.name}</p>
                            {entry.distance && <p className="text-[14px] text-bd-slate">{entry.distance}</p>}
                          </div>
                          <span className="bd-badge shrink-0 capitalize">{entry.category}</span>
                        </div>
                        {entry.note && <p className="mt-1.5 text-[15px] leading-relaxed text-bd-ink">{entry.note}</p>}
                        {entry.link && (
                          <a
                            href={entry.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="prop-text prop-ring mt-1 inline-flex h-11 items-center gap-1 text-[14px] font-semibold"
                          >
                            More about {entry.name}
                            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* Notices tab */}
            {activeTab === 'notices' && (
              <section className={`${cardCls} p-5 sm:p-6`}>
                <h3 className="font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">Notice board</h3>
                {noticesLoading && (
                  <div className="mt-4 space-y-3" aria-label="Loading">
                    {[0, 1].map((k) => <div key={k} className="bd-skeleton h-24" />)}
                  </div>
                )}
                {!noticesLoading && (notices === null || notices.length === 0) && (
                  <p className="mt-4 rounded-2xl bg-bd-lilac-50 py-8 text-center text-[15px] text-bd-slate">No notices right now.</p>
                )}
                {!noticesLoading && notices && notices.length > 0 && (
                  <ul className="mt-4 space-y-3">
                    {notices.map((n) => (
                      <li
                        key={n.id}
                        className={`rounded-2xl p-4 ${n.category === 'urgent' ? 'bg-[#FDECEC]' : 'bg-bd-lilac-50 ring-1 ring-bd-ink/[0.06]'}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className={`flex items-start gap-1.5 text-[16px] font-semibold ${n.category === 'urgent' ? 'text-bd-danger' : 'text-bd-ink'}`}>
                            {n.is_pinned && (
                              <>
                                <Pin className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                                <span className="sr-only">Pinned: </span>
                              </>
                            )}
                            {n.title}
                          </p>
                          <span className={`bd-badge shrink-0 capitalize ${n.category === 'urgent' ? 'bg-white text-bd-danger' : n.category === 'payment' ? 'bd-badge-peach' : n.category === 'event' ? 'bd-badge-success' : 'bg-white'}`}>
                            {n.category}
                          </span>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed text-bd-ink">{n.body}</p>
                        <p className="mt-2 text-[13px] text-bd-slate">{formatDate(n.published_at)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* Feedback tab */}
            {activeTab === 'feedback' && (
              <section className={`${cardCls} p-5 sm:p-6`}>
                <h3 className="font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">Rate your stay</h3>
                {fbSuccess ? (
                  <div role="status" className="mt-4 rounded-2xl bg-[#E7F4EC] px-4 py-6 text-center">
                    <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-bd-success" aria-hidden="true" />
                    <p className="text-[16px] font-semibold text-bd-ink">Thank you for your feedback</p>
                    <p className="mt-1 text-[14px] text-bd-slate">It helps {tenant.name} get better.</p>
                  </div>
                ) : (
                  <form onSubmit={submitFeedback} className="mt-5 space-y-5">
                    {([
                      { label: 'Overall experience', state: fbRating,  set: setFbRating },
                      { label: 'Cleanliness',        state: fbClean,   set: setFbClean },
                      { label: 'Staff',              state: fbStaff,   set: setFbStaff },
                      { label: 'Value for money',    state: fbValue,   set: setFbValue },
                    ] as const).map(({ label, state, set }) => (
                      <fieldset key={label}>
                        <legend className="mb-2 text-[14px] font-medium text-bd-ink">{label}</legend>
                        <div className="flex gap-2">
                          {[1,2,3,4,5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => (set as any)(n)}
                              aria-pressed={n === state}
                              aria-label={`${n} out of 5`}
                              className={`prop-ring flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                                n <= state ? 'bg-prop-soft text-prop-text' : 'bg-white text-bd-ink/25 ring-1 ring-inset ring-bd-ink/15 hover:text-bd-ink/50'
                              }`}
                            >
                              <Star className={`h-5 w-5 ${n <= state ? 'fill-current' : ''}`} aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      </fieldset>
                    ))}
                    <fieldset>
                      <legend className="mb-2 text-[14px] font-medium text-bd-ink">Would you recommend {tenant.name}?</legend>
                      <div className="flex gap-2">
                        {[true, false].map((v) => (
                          <button
                            key={String(v)}
                            type="button"
                            onClick={() => setFbRecommend(v)}
                            aria-pressed={fbRecommend === v}
                            className={`prop-ring h-11 min-w-[88px] rounded-full px-5 text-[15px] font-semibold transition-colors ${
                              fbRecommend === v ? 'prop-chip-on' : 'bg-white text-bd-ink ring-1 ring-inset ring-bd-ink/15 hover:ring-bd-ink/30'
                            }`}
                          >
                            {v ? 'Yes' : 'No'}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    <label className="block">
                      <span className="mb-1.5 block text-[14px] font-medium text-bd-ink">
                        Anything else? <span className="font-normal text-bd-slate">(optional)</span>
                      </span>
                      <textarea
                        value={fbComments}
                        onChange={(e) => setFbComments(e.target.value)}
                        rows={3}
                        placeholder="What went well, or what could be better"
                        className={`${inputCls} resize-none`}
                      />
                    </label>
                    {fbError && (
                      <p role="alert" className="flex items-center gap-2.5 rounded-2xl bg-[#FDECEC] p-4 text-[15px] text-bd-danger">
                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />{fbError}
                      </p>
                    )}
                    <button type="submit" disabled={fbSending} className="prop-btn prop-ring w-full">
                      {fbSending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Star className="h-4 w-4" aria-hidden="true" />}
                      {fbSending ? 'Sending…' : 'Send feedback'}
                    </button>
                  </form>
                )}
              </section>
            )}

            {/* Start new lookup */}
            <button
              type="button"
              onClick={() => { setResult(null); setRef(''); setPhone(''); setActiveTab('booking') }}
              className="prop-ring mx-auto flex h-11 items-center rounded-full px-4 text-[14px] font-semibold text-bd-slate hover:bg-white hover:text-bd-ink"
            >
              Look up a different booking
            </button>
          </div>
        )}

        {!result && tenant.phone && (
          <p className="flex flex-wrap items-center justify-center gap-x-1.5 text-center text-[14px] text-bd-slate">
            <Phone className="h-4 w-4" aria-hidden="true" />
            Can&apos;t find it? Call
            <a href={`tel:${tenant.phone}`} className="prop-text prop-ring inline-flex h-11 items-center font-semibold underline underline-offset-2">{tenant.phone}</a>
          </p>
        )}
      </div>
    </PropertyShell>
  )
}
