'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Check, Loader2, AlertTriangle, ShieldCheck } from 'lucide-react'
import { GuestStepper } from '@/components/public/guest-stepper'
import { DatePicker } from '@/components/ui/date-picker'
import { GhanaCardCapture } from '@/components/public/ghana-card-capture'
import { formatMoney, formatDate } from '@/lib/format'
import { offerOn, quoteStay, todayISO, type RateOverride } from '@/lib/pricing/rate-overrides'

type RoomOption = {
  room_id:     string
  room_number: string
  block:       string | null
  floor:       number | null
  capacity:    number
  beds_taken:  number
  free_beds:   number
}

type Category = {
  id: string
  name: string
  description: string | null
  base_rate: number
  rate_unit: string
  available: number
  rooms?: RoomOption[]
}

interface Props {
  tenant: { slug: string; name: string }
  categories: Category[]
  /** Seasonal prices and discounts (Settings → Rates); the server charges the same. */
  rateOverrides?: RateOverride[]
}

type Form = {
  first_name: string
  last_name: string
  phone: string
  email: string
  gender: '' | 'male' | 'female' | 'prefer_not_to_say'
  institution: string
  student_id: string
  programme: string
  emergency_contact_name: string
  emergency_contact_phone: string
  category_id: string
  room_id:     string         // '' = "Auto-assign"
  bed_label:   string         // '' = "Any free bed"
  check_in_date: string
  check_out_date: string
  notes: string
}

const STEPS = ['Your details', 'Room', 'Ghana Card', 'Review'] as const

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

function addMonths(iso: string, months: number) {
  const d = new Date(iso + 'T00:00:00')
  d.setMonth(d.getMonth() + months)
  return d.toISOString().slice(0, 10)
}

export function SelfCheckinFlow({ tenant, categories, rateOverrides = [] }: Props) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [form, setForm] = useState<Form>({
    first_name: '',
    last_name:  '',
    phone:      '',
    email:      '',
    gender:     '',
    institution: '',
    student_id:  '',
    programme:   '',
    emergency_contact_name:  '',
    emergency_contact_phone: '',
    category_id: '',
    room_id:     '',
    bed_label:   '',
    check_in_date:  todayIso(),
    check_out_date: addMonths(todayIso(), 4),
    notes: '',
  })
  const [frontFile, setFrontFile] = useState<File | null>(null)
  const [frontPreview, setFrontPreview] = useState<string | null>(null)
  const [backFile, setBackFile] = useState<File | null>(null)
  const [backPreview, setBackPreview] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedCategory = categories.find((c) => c.id === form.category_id) ?? null

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function canAdvance(): boolean {
    if (step === 0) {
      return form.first_name.trim().length > 0
        && form.last_name.trim().length > 0
        && form.phone.replace(/\D/g, '').length >= 10
    }
    if (step === 1) return !!form.category_id && form.check_in_date < form.check_out_date
    if (step === 2) return !!frontFile && !!backFile
    return true
  }

  /** Why Continue is off, said beside it (never a silent disabled button). */
  function blockedReason(): string | null {
    if (step === 0) {
      const missing = [
        !form.first_name.trim() && 'first name',
        !form.last_name.trim() && 'last name',
        form.phone.replace(/\D/g, '').length < 10 && 'a phone number of at least 10 digits',
      ].filter(Boolean) as string[]
      if (missing.length === 0) return null
      const list = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}`
      return `Add your ${list} to continue.`
    }
    if (step === 1) {
      if (!form.category_id) return 'Choose a room type to continue.'
      if (!(form.check_in_date < form.check_out_date)) return 'Choose a check-out date after your check-in date.'
      return null
    }
    if (step === 2) {
      if (!frontFile && !backFile) return 'Add photos of both sides of your Ghana Card to continue.'
      if (!frontFile) return 'Add a photo of the front of your Ghana Card to continue.'
      if (!backFile) return 'Add a photo of the back of your Ghana Card to continue.'
    }
    return null
  }

  async function submit() {
    if (!frontFile || !backFile) return
    setSubmitting(true)
    setError(null)

    const payload = {
      first_name: form.first_name.trim(),
      last_name:  form.last_name.trim(),
      phone:      form.phone.replace(/[\s\-()]/g, ''),
      email:      form.email.trim() || null,
      gender:     form.gender || null,
      institution: form.institution.trim() || null,
      student_id:  form.student_id.trim() || null,
      programme:   form.programme.trim() || null,
      emergency_contact_name:  form.emergency_contact_name.trim() || null,
      emergency_contact_phone: form.emergency_contact_phone.replace(/[\s\-()]/g, '') || null,
      category_id: form.category_id,
      room_id:     form.room_id || null,
      bed_label:   form.bed_label || null,
      check_in_date:  form.check_in_date,
      check_out_date: form.check_out_date,
      notes: form.notes.trim() || null,
    }

    const fd = new FormData()
    fd.append('payload', JSON.stringify(payload))
    fd.append('ghana_card_front', frontFile)
    fd.append('ghana_card_back',  backFile)

    try {
      const res = await fetch(`/api/public/${tenant.slug}/self-checkin`, {
        method: 'POST',
        body:   fd,
      })
      const json = await res.json()

      if (!res.ok) {
        const msg = typeof json.error === 'string'
          ? json.error
          : 'Something went wrong. Please try again.'
        setError(msg)
        setSubmitting(false)
        return
      }

      if (json.authorization_url) {
        window.location.href = json.authorization_url
        return
      }

      // Paystack URL missing — surface reason before sending to success page
      const reason = typeof json.message === 'string'
        ? json.message
        : 'Online payment unavailable. Pay at the front desk.'
      const params = new URLSearchParams({
        ref: json.booking_ref,
        notice: reason,
      })
      router.push(`/checkin/${tenant.slug}/success?${params.toString()}`)
    } catch {
      setError('Network error. Please try again.')
      setSubmitting(false)
    }
  }

  const total = selectedCategory
    ? quoteStay({
        baseRate: selectedCategory.base_rate,
        rateUnit: selectedCategory.rate_unit,
        categoryId: selectedCategory.id,
        checkIn: form.check_in_date || todayISO(),
        checkOut: form.check_out_date,
        overrides: rateOverrides,
      }).total
    : 0

  const reason = blockedReason()

  return (
    <div className="space-y-5">
      <GuestStepper steps={STEPS} current={step + 1} label="Check-in progress" />

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl bg-[#FDECEC] p-4 text-[15px] text-bd-danger">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}

      <section className="rounded-[20px] bg-white p-5 ring-1 ring-bd-ink/[0.08] sm:p-7">
        <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-bd-ink">{STEP_TITLES[step]}</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-bd-slate">{STEP_HINTS[step]}</p>
        {(step === 0 || step === 1) && (
          <p className="mt-2 text-[13px] text-bd-slate">
            Fields marked <span className="font-semibold text-bd-danger" aria-hidden="true">*</span>
            <span className="sr-only">with a star</span> are required.
          </p>
        )}

        <div className="mt-6">
        {/* ── Step 0: details ───────────────────────────────────── */}
        {step === 0 && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="First name" required>
                <input
                  type="text"
                  autoComplete="given-name"
                  value={form.first_name}
                  onChange={(e) => set('first_name', e.target.value)}
                  className={inputCls}
                  required
                />
              </Field>
              <Field label="Last name" required>
                <input
                  type="text"
                  autoComplete="family-name"
                  value={form.last_name}
                  onChange={(e) => set('last_name', e.target.value)}
                  className={inputCls}
                  required
                />
              </Field>
            </div>
            <Field label="Phone number" required hint="We'll use this to reach you about your room.">
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="e.g. 024 400 0000"
                value={form.phone}
                onChange={(e) => set('phone', e.target.value)}
                className={inputCls}
                required
              />
            </Field>
            <Field label="Email" optional>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Gender" optional>
              <select
                value={form.gender}
                onChange={(e) => set('gender', e.target.value as Form['gender'])}
                className={selectCls}
              >
                <option value="">Prefer not to say</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </Field>

            <fieldset className="space-y-4 border-t border-bd-ink/10 pt-5">
              <legend className="sr-only">School</legend>
              <p aria-hidden="true" className="!mt-0 text-[16px] font-semibold text-bd-ink">School</p>
              <Field label="Institution" optional>
                <input
                  type="text"
                  value={form.institution}
                  onChange={(e) => set('institution', e.target.value)}
                  className={inputCls}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Student ID" optional>
                  <input
                    type="text"
                    value={form.student_id}
                    onChange={(e) => set('student_id', e.target.value)}
                    className={inputCls}
                  />
                </Field>
                <Field label="Programme" optional>
                  <input
                    type="text"
                    value={form.programme}
                    onChange={(e) => set('programme', e.target.value)}
                    className={inputCls}
                  />
                </Field>
              </div>
            </fieldset>

            <fieldset className="space-y-4 border-t border-bd-ink/10 pt-5">
              <legend className="sr-only">Emergency contact</legend>
              <p aria-hidden="true" className="!mt-0 text-[16px] font-semibold text-bd-ink">Emergency contact</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name" optional>
                  <input
                    type="text"
                    value={form.emergency_contact_name}
                    onChange={(e) => set('emergency_contact_name', e.target.value)}
                    className={inputCls}
                  />
                </Field>
                <Field label="Phone number" optional>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={form.emergency_contact_phone}
                    onChange={(e) => set('emergency_contact_phone', e.target.value)}
                    className={inputCls}
                  />
                </Field>
              </div>
            </fieldset>
          </div>
        )}

        {/* ── Step 1: room ──────────────────────────────────────── */}
        {step === 1 && (
          <div className="space-y-6">
            <fieldset>
              <legend className="mb-3 block text-[14px] font-medium text-bd-ink">
                Room type<span className="text-bd-danger" aria-hidden="true"> *</span>
              </legend>
              <div className="space-y-3">
                {categories.map((c) => {
                  const offer = offerOn(c.base_rate, c.id, form.check_in_date || todayISO(), rateOverrides)
                  const on = form.category_id === c.id
                  return (
                    <label
                      key={c.id}
                      className={`flex cursor-pointer items-start gap-3.5 rounded-2xl p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[rgb(var(--prop-text))] ${
                        on ? 'bg-prop-soft ring-2 ring-prop' : 'bg-white ring-1 ring-bd-ink/15 hover:ring-bd-ink/30'
                      }`}
                    >
                      <input
                        type="radio"
                        name="category"
                        value={c.id}
                        checked={on}
                        onChange={() => {
                          set('category_id', c.id)
                          set('room_id',   '')
                          set('bed_label', '')
                        }}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                          on ? 'bg-prop' : 'ring-2 ring-inset ring-bd-ink/25'
                        }`}
                      >
                        {on && <span className="h-2 w-2 rounded-full bg-white" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] font-semibold text-bd-ink">{c.name}</span>
                        {c.description && (
                          <span className="mt-0.5 block text-[14px] leading-snug text-bd-slate">{c.description}</span>
                        )}
                        <span className="mt-1.5 block text-[13px] font-medium text-bd-slate">
                          {c.available} {c.available === 1 ? 'bed' : 'beds'} free
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        {offer.was !== null && (
                          <s className="bd-num block text-[13px] text-bd-slate">
                            <span className="sr-only">Usually </span>{formatMoney(offer.was)}
                          </s>
                        )}
                        <span className="bd-num block text-[16px] font-semibold text-bd-ink">{formatMoney(offer.price)}</span>
                        <span className="block text-[13px] text-bd-slate">per {c.rate_unit}</span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>

            {/* Room + bed pickers — appear once a category is chosen */}
            {selectedCategory && selectedCategory.rooms && selectedCategory.rooms.length > 0 && (
              <div className="space-y-4 rounded-2xl bg-bd-lilac-50 p-4 ring-1 ring-bd-ink/[0.06]">
                <p className="text-[15px] font-semibold text-bd-ink">
                  Pick a room <span className="font-normal text-bd-slate">(optional)</span>
                </p>

                <Field label="Room">
                  <select
                    value={form.room_id}
                    onChange={(e) => {
                      set('room_id', e.target.value)
                      set('bed_label', '')
                    }}
                    className={selectCls}
                  >
                    <option value="">Any available room</option>
                    {selectedCategory.rooms.map((r) => {
                      const label = r.block
                        ? `Block ${r.block} · Room ${r.room_number}`
                        : `Room ${r.room_number}`
                      const beds = r.capacity > 1
                        ? ` · ${r.free_beds}/${r.capacity} beds free`
                        : ''
                      const floor = r.floor !== null ? ` · Floor ${r.floor}` : ''
                      return (
                        <option key={r.room_id} value={r.room_id}>
                          {label}{floor}{beds}
                        </option>
                      )
                    })}
                  </select>
                </Field>

                {form.room_id && (() => {
                  const room = selectedCategory.rooms!.find((r) => r.room_id === form.room_id)
                  if (!room || room.capacity <= 1) return null
                  const bedOptions: string[] = []
                  for (let i = 1; i <= room.capacity; i++) bedOptions.push(`Bed ${i}`)
                  return (
                    <Field
                      label={`Bed (${room.free_beds} of ${room.capacity} free)`}
                      hint="The front desk notes your choice and confirms your bed at check-in."
                    >
                      <select
                        value={form.bed_label}
                        onChange={(e) => set('bed_label', e.target.value)}
                        className={selectCls}
                      >
                        <option value="">No preference</option>
                        {bedOptions.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </Field>
                  )
                })()}
              </div>
            )}

            <div className="grid gap-4 border-t border-bd-ink/10 pt-5 sm:grid-cols-2">
              <Field label="Check-in date" as="div" required>
                <DatePicker
                  aria-label="Check-in date"
                  value={form.check_in_date}
                  min={todayIso()}
                  onValueChange={(v) => set('check_in_date', v)}
                  size="lg"
                  className={dateCls}
                />
              </Field>
              <Field label="Check-out date" as="div" required>
                <DatePicker
                  aria-label="Check-out date"
                  value={form.check_out_date}
                  min={form.check_in_date}
                  onValueChange={(v) => set('check_out_date', v)}
                  size="lg"
                  className={dateCls}
                />
              </Field>
            </div>
          </div>
        )}

        {/* ── Step 2: Ghana Card ────────────────────────────────── */}
        {step === 2 && (
          <div className="space-y-4">
            <GhanaCardCapture
              label="Front"
              previewUrl={frontPreview}
              onCapture={(f, url) => {
                setFrontFile(f)
                setFrontPreview(url)
              }}
              onClear={() => {
                setFrontFile(null)
                setFrontPreview(null)
              }}
            />
            <GhanaCardCapture
              label="Back"
              previewUrl={backPreview}
              onCapture={(f, url) => {
                setBackFile(f)
                setBackPreview(url)
              }}
              onClear={() => {
                setBackFile(null)
                setBackPreview(null)
              }}
            />
            <p className="flex items-start gap-2 text-[14px] leading-relaxed text-bd-slate">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-prop-text" aria-hidden="true" />
              Only {tenant.name} sees these photos, to confirm who you are.
            </p>
          </div>
        )}

        {/* ── Step 3: review ────────────────────────────────────── */}
        {step === 3 && selectedCategory && (
          <div className="space-y-5">
            <dl className="divide-y divide-bd-ink/[0.07] rounded-2xl bg-bd-lilac-50 px-4 ring-1 ring-bd-ink/[0.06]">
              <Row k="Name" v={`${form.first_name} ${form.last_name}`} />
              <Row k="Phone" v={form.phone} />
              {form.email && <Row k="Email" v={form.email} />}
              {form.institution && <Row k="Institution" v={form.institution} />}
              <Row k="Room" v={selectedCategory.name} />
              <Row k="Check-in" v={formatDate(form.check_in_date)} />
              <Row k="Check-out" v={formatDate(form.check_out_date)} />
            </dl>
            <div className="flex items-baseline justify-between gap-4 px-1">
              <span className="text-[16px] font-semibold text-bd-ink">Total to pay</span>
              <span className="bd-num font-display text-[24px] font-bold tracking-[-0.02em] text-bd-ink">{formatMoney(total)}</span>
            </div>
            <Field label="Anything the front desk should know?" optional>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => set('notes', e.target.value)}
                className={inputCls}
              />
            </Field>
            <p className="flex items-start gap-2.5 rounded-2xl bg-prop-soft p-4 text-[14px] leading-relaxed text-bd-ink">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-prop-text" aria-hidden="true" />
              You&apos;ll pay on Paystack&apos;s secure page with Mobile Money, card or bank transfer. Then show your check-in code at the front desk and they will give you your room.
            </p>
          </div>
        )}
        </div>
      </section>

      <div>
        <div className="flex items-center gap-3">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={submitting}
              className="bd-btn-secondary prop-ring"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
          )}

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              disabled={!canAdvance()}
              aria-describedby={reason ? 'checkin-blocked' : undefined}
              className={`prop-btn prop-ring flex-1 ${DISABLED}`}
            >
              Continue
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={submitting || !canAdvance()}
              className={`prop-btn prop-ring flex-1 ${DISABLED}`}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {submitting ? 'Submitting…' : `Pay ${formatMoney(total)}`}
            </button>
          )}
        </div>
        {reason && (
          <p id="checkin-blocked" className="mt-2.5 text-center text-[14px] text-bd-slate" aria-live="polite">
            {reason}
          </p>
        )}
      </div>
    </div>
  )
}

/** Disabled main button: readable (≥3:1) neutral, not a washed-out tint. */
const DISABLED = 'disabled:bg-bd-ink/10 disabled:text-bd-slate disabled:opacity-100'

const STEP_TITLES = ['About you', 'Choose your room', 'Your Ghana Card', 'Check and pay'] as const
const STEP_HINTS = [
  'The front desk uses these to set up your stay.',
  'Pick a room type and your dates. Prices update for the dates you choose.',
  'Take a clear photo of both sides. Hold the phone close so the text is sharp.',
  'Make sure everything is right, then pay to finish.',
] as const

const inputCls = 'bd-input focus:ring-prop'
const selectCls = 'bd-select focus:ring-prop'
const dateCls = 'h-12 rounded-2xl border-bd-ink/25 bg-white px-4 text-[16px] md:h-12 md:text-[16px]'

function Field({
  label,
  hint,
  optional = false,
  required = false,
  as = 'label',
  children,
}: {
  label: string
  hint?: string
  optional?: boolean
  /** Shows the red star (the input keeps its own required attribute). */
  required?: boolean
  /** 'div' when the control brings its own label (date picker) */
  as?: 'label' | 'div'
  children: React.ReactNode
}) {
  const Tag = as
  return (
    <Tag className="block">
      <span className="mb-1.5 block text-[14px] font-medium text-bd-ink">
        {label}
        {required && <span className="text-bd-danger" aria-hidden="true"> *</span>}
        {optional && <span className="font-normal text-bd-slate"> (optional)</span>}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-[13px] leading-snug text-bd-slate">{hint}</span>}
    </Tag>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 text-[15px]">
      <dt className="text-bd-slate">{k}</dt>
      <dd className="text-right font-medium text-bd-ink">{v}</dd>
    </div>
  )
}
