'use client'

import { useState, useEffect } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, Check, Users, Share2, Phone, Clock, UsersRound, CreditCard, Wallet } from 'lucide-react'
import { amenityLabel } from '@/lib/amenity-icons'
import { Price, DealTag } from '@/components/public/price'
import { offerOn, quoteStay, todayISO, type RateOverride, type RoomOffer } from '@/lib/pricing/rate-overrides'
import { calendarPrice, stayAvailability, stayDates, unavailableMessage, type CalendarDay, type RoomCalendar } from '@/lib/connect/calendar'
import { roomTypeAvailability, type AvailabilityStatus } from '@/lib/listing-display'
import { trackMarketplaceEvent } from '@/lib/analytics/track'
import { postToWidget } from '@/components/public/embed-bridge'

/* ── Types ─────────────────────────────────────────────────────────────── */

interface Category {
  id: string
  name: string
  type: string
  base_rate: number
  rate_unit: string
  capacity: number
  amenities: string[]
  description: string | null
  image_urls: string[]
  available: number
  total: number
  /** Today's price (lib/booking/public-rooms.ts); base_rate when absent. */
  offer?: RoomOffer
  /** Seasonal prices and discounts that can apply to this room type. */
  rate_overrides?: RateOverride[]
  /** Nights a property's own system has opened (Beddilo Connect); when
   *  present, only these dates can be booked, at these prices. */
  calendar?: CalendarDay[]
}

/** The price shown on a room card: today's offer, or the usual price. */
function cardOffer(cat: Category): RoomOffer {
  return cat.offer ?? { price: cat.base_rate, was: null, deal: null }
}

interface Tenant {
  id: string
  name: string
  slug: string
  brandColor: string
  /** The property's own phone (tenants.contact_phone), for the
   *  confirmation's call and WhatsApp buttons. */
  contactPhone?: string | null
  roommate_matching_enabled?: boolean
  /** hostel | hotel — decides how availability is said, as on the
   *  property page. */
  businessType?: string | null
  /** How the guest pays (lib/booking/checkout-mode.ts): online goes
   *  straight to Paystack after booking; otherwise they pay on arrival. */
  checkoutMode?: 'online' | 'pay_at_property'
}

interface BookingFlowProps {
  categories: Category[]
  tenant: Tenant
  /** Room type picked on the marketplace listing (?room=). Opens straight
   *  at the details step when that type exists and isn't sold out;
   *  otherwise the flow starts at the room picker as usual. */
  initialCategoryId?: string | null
  /** Shown inside the booking widget on the owner's website: Paystack
   *  opens in the whole window (via the widget), not inside the frame. */
  embedded?: boolean
}

/** The category to open the flow on, under the same rule the room picker
 *  applies: it must exist and not be sold out. */
export function preselectedCategory<C extends { id: string; available: number }>(
  categories: C[],
  id: string | null | undefined,
): C | null {
  if (!id) return null
  return categories.find((c) => c.id === id && c.available > 0) ?? null
}

interface OccupantMatchingProfile {
  cleanliness: number | null
  sleep_schedule: 'early_bird' | 'night_owl' | 'flexible' | null
  study_preference: 'in_room_quiet' | 'in_room_background_noise' | 'library' | null
  guest_frequency: 'none' | 'rare' | 'frequent' | null
  noise_tolerance: number | null
  ac_preference: 'ac_cold' | 'fan_only' | 'no_preference' | null
  hobbies: string[]
  religion: 'christian' | 'muslim' | 'traditional' | 'other' | 'none' | 'prefer_not_to_say' | null
  religiosity_level: 'devout' | 'moderate' | 'not_religious' | null
  relationship_status: 'single' | 'in_relationship' | 'married' | null
}

/* ── Helpers ───────────────────────────────────────────────────────────── */

/** YYYY-MM-DD of the following day — stays need at least one night. */
function dayAfter(isoDate: string) {
  const d = new Date(`${isoDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().split('T')[0]
}

function formatGHS(pesewas: number) {
  return new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' }).format(pesewas / 100)
}

const RATE_LABEL: Record<string, string> = {
  night:    '/ night',
  week:     '/ week',
  month:    '/ month',
  semester: '/ semester',
}

/** "3 nights", "1 semester" */
function unitCount(units: number, rateUnit: string) {
  return `${units} ${rateUnit}${units === 1 ? '' : 's'}`
}

const TYPE_LABEL: Record<string, string> = {
  single:  'Single Room',
  double:  'Double Room',
  triple:  'Triple Room',
  suite:   'Suite',
  dormitory: 'Dormitory',
}

/* ── Availability ──────────────────────────────────────────────────────── */

/* The same words as the property page (roomTypeAvailability), said calmly:
   no red, no "only N left" (DESIGN.md: calm about money, no fake urgency).
   Fully booked is said once, where the Book button would be. */
function FreeBeds({ status }: { status: AvailabilityStatus | null }) {
  if (!status || status.tone === 'full') return null
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-bd-success">
      <span className="h-1.5 w-1.5 rounded-full bg-bd-success" aria-hidden="true" />
      {status.label}
    </span>
  )
}

/* ── Step 1 — Room Picker ──────────────────────────────────────────────── */

function RoomPicker({
  categories,
  businessType,
  onSelect,
}: {
  categories: Category[]
  businessType: string
  onSelect: (cat: Category) => void
}) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
      {categories.map(cat => {
        const status = roomTypeAvailability(cat, businessType)
        // Same rule as preselectedCategory: no free beds or rooms, no booking.
        const sold = status?.tone === 'full'
        const typeLabel = cat.type ? (TYPE_LABEL[cat.type] ?? null) : null
        const meta = [`${cat.capacity} per room`, typeLabel].filter(Boolean).join(' · ')
        // A room without photos is a compact card instead of an empty
        // picture box, so a phone shows several rooms per screen.
        const hasPhoto = cat.image_urls.length > 0

        return (
          <li key={cat.id} className="bd-card flex flex-col overflow-hidden">
            {hasPhoto && (
              <div className="relative aspect-[3/2] overflow-hidden bg-bd-lilac">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cat.image_urls[0]}
                  alt={cat.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                {cat.image_urls.length > 1 && (
                  <span className="absolute bottom-3 right-3 rounded-full bg-white/95 px-2.5 py-1 text-[12px] font-semibold text-bd-ink">
                    {cat.image_urls.length} photos
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-1 flex-col p-5">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                <h3 className={`font-display text-[18px] font-bold leading-snug tracking-[-0.02em] ${sold ? 'text-bd-slate' : 'text-bd-ink'}`}>{cat.name}</h3>
                <span className="shrink-0 pt-1"><FreeBeds status={status} /></span>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-[14px] text-bd-slate">
                <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {meta}
                {!hasPhoto && <span> · No photos yet</span>}
              </p>
              {cat.description && (
                <p className="mt-2.5 line-clamp-2 text-[14px] leading-relaxed text-bd-slate">{cat.description}</p>
              )}
              {cat.amenities.length > 0 && (
                <p className="mt-2.5 text-[14px] text-bd-ink/80">
                  {cat.amenities.slice(0, 4).map(amenityLabel).join(' · ')}
                  {cat.amenities.length > 4 && <span className="text-bd-slate"> · +{cat.amenities.length - 4} more</span>}
                </p>
              )}

              <div className="mt-auto pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-bd-ink/[0.08] pt-4">
                <div className="min-w-0">
                  <Price amount={cardOffer(cat).price} was={cardOffer(cat).was} unit={cat.rate_unit} size="lg" />
                  {cardOffer(cat).deal && <DealTag deal={cardOffer(cat).deal!} className="mt-1.5" />}
                </div>
                {sold ? (
                  <span className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-bd-lilac px-4 text-[14px] font-semibold text-bd-slate">
                    <Clock className="h-4 w-4" aria-hidden="true" /> Fully booked
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelect(cat)}
                    aria-label={`Book ${cat.name}`}
                    className="bd-btn-primary bd-focus shrink-0 px-5"
                  >
                    Book <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/* ── Step 2 — Details Form ─────────────────────────────────────────────── */

interface FormData {
  first_name: string
  last_name: string
  phone: string
  email: string
  institution: string
  student_id: string
  gender: string
  date_of_birth: string
  national_id_type: string
  national_id_number: string
  check_in_date: string
  check_out_date: string
  notes: string
}

/* Shared field styles: 16 px text so phones don't zoom (DESIGN.md §7). */
const FIELD = 'bd-input min-h-[48px]'
const LABEL = 'mb-1.5 block text-[14px] font-semibold text-bd-ink'
const OPTIONAL = <span className="font-normal text-bd-slate">(optional)</span>
const REQUIRED = <span className="text-bd-danger" aria-hidden="true">*</span>

/* A framed card section with its legend as the card's heading. The legend
   floats so it sits inside the card's padding rather than on its edge. */
function Section({
  legend,
  children,
  className = '',
}: {
  legend: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <fieldset className={`bd-card min-w-0 p-5 sm:p-6 ${className}`}>
      <legend className="float-left w-full font-display text-[18px] font-bold tracking-[-0.02em] text-bd-ink">
        {legend}
      </legend>
      <div className="clear-both pt-4">{children}</div>
    </fieldset>
  )
}

function CardSelector<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; desc?: string; icon: string }[]
  value: T | null
  onChange: (val: T) => void
}) {
  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
      {options.map(opt => {
        const isSelected = value === opt.value
        return (
          <button
            key={String(opt.value)}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(opt.value === value ? null as any : opt.value)}
            className={`bd-focus flex min-h-[48px] flex-col rounded-2xl p-3.5 text-left transition-colors motion-reduce:transition-none ${
              isSelected
                ? 'bg-bd-violet-50 ring-2 ring-inset ring-bd-violet'
                : 'bg-white ring-1 ring-inset ring-bd-ink/15 hover:bg-bd-lilac'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="text-xl" aria-hidden="true">{opt.icon}</span>
              <span className="text-[15px] font-semibold text-bd-ink">{opt.label}</span>
              {isSelected && <Check className="ml-auto h-4 w-4 shrink-0 text-bd-violet" aria-hidden="true" />}
            </span>
            {opt.desc && (
              <span className="mt-1 text-[13px] leading-snug text-bd-slate">{opt.desc}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function CompactSelector<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; icon: string }[]
  value: T | null
  onChange: (val: T) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(opt => {
        const isSelected = value === opt.value
        return (
          <button
            key={String(opt.value)}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(opt.value === value ? null as any : opt.value)}
            className={`bd-focus inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full px-4 text-left transition-colors motion-reduce:transition-none ${
              isSelected
                ? 'bg-bd-violet-50 ring-2 ring-inset ring-bd-violet'
                : 'bg-white ring-1 ring-inset ring-bd-ink/15 hover:bg-bd-lilac'
            }`}
          >
            <span className="text-lg" aria-hidden="true">{opt.icon}</span>
            <span className="text-[14px] font-semibold text-bd-ink">{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}

function DetailsForm({
  category,
  roommate_matching_enabled,
  checkoutMode,
  onBack,
  onSubmit,
  loading,
  slug,
}: {
  category: Category
  slug: string
  roommate_matching_enabled: boolean
  checkoutMode: 'online' | 'pay_at_property'
  onBack: () => void
  onSubmit: (data: FormData & { matching_profile: OccupantMatchingProfile | null }) => void
  loading: boolean
}) {
  const today = new Date().toISOString().split('T')[0]
  const [form, setForm] = useState<FormData>({
    first_name: '',
    last_name: '',
    phone: '',
    email: '',
    institution: '',
    student_id: '',
    gender: '',
    date_of_birth: '',
    national_id_type: '',
    national_id_number: '',
    check_in_date: today,
    check_out_date: '',
    notes: '',
  })

  const [matchingProfile, setMatchingProfile] = useState<OccupantMatchingProfile>({
    cleanliness: null,
    sleep_schedule: null,
    study_preference: null,
    guest_frequency: null,
    noise_tolerance: null,
    ac_preference: null,
    hobbies: [],
    religion: null,
    religiosity_level: null,
    relationship_status: null,
  })

  const cleanlinessOptions = [
    { value: 1, label: 'Casual', desc: 'Relaxed about tidy spaces', icon: '🛋️' },
    { value: 2, label: 'Moderate', desc: 'Tidy but not obsessed', icon: '🧸' },
    { value: 3, label: 'Clean', desc: 'Keep things organized', icon: '🧼' },
    { value: 4, label: 'Very neat', desc: 'Regular cleaning schedule', icon: '✨' },
    { value: 5, label: 'Spotless', desc: 'Highly organized/meticulous', icon: '🧹' },
  ]

  const sleepOptions = [
    { value: 'early_bird', label: 'Early bird', desc: 'Sleep early, wake up early', icon: '🌅' },
    { value: 'night_owl', label: 'Night owl', desc: 'Sleep late, wake up late', icon: '🦉' },
    { value: 'flexible', label: 'Flexible', desc: 'Varies day-to-day', icon: '🔄' },
  ]

  const studyOptions = [
    { value: 'in_room_quiet', label: 'Quiet room', desc: 'Need silence in room', icon: '🤫' },
    { value: 'in_room_background_noise', label: 'BG noise', desc: 'Fine with normal noise', icon: '🎧' },
    { value: 'library', label: 'Library/desk', desc: 'Usually study elsewhere', icon: '🏫' },
  ]

  const guestOptions = [
    { value: 'none', label: 'No guests', desc: 'Prefer a guest-free room', icon: '🚫' },
    { value: 'rare', label: 'Occasional', desc: 'Rare/short visits only', icon: '👥' },
    { value: 'frequent', label: 'Frequent', desc: 'Host friends/study groups', icon: '🎉' },
  ]

  const noiseOptions = [
    { value: 1, label: 'Silent', desc: 'Need absolute quiet to rest', icon: '🔇' },
    { value: 2, label: 'Low noise', desc: 'Can handle quiet talk', icon: '🔉' },
    { value: 3, label: 'Moderate', desc: 'Average noise levels', icon: '🔊' },
    { value: 4, label: 'Loud', desc: 'Can handle active room', icon: '⚡' },
    { value: 5, label: 'Heavy', desc: 'Can sleep through anything', icon: '🎸' },
  ]

  const acOptions = [
    { value: 'ac_cold', label: 'Cold AC', desc: 'AC running cold preferred', icon: '❄️' },
    { value: 'fan_only', label: 'Fan only', desc: 'Prefer fan or natural breeze', icon: '🌀' },
    { value: 'no_preference', label: 'No preference', desc: 'Either is perfectly fine', icon: '🍃' },
  ]

  const religionOptions = [
    { value: 'christian', label: 'Christian', icon: '⛪' },
    { value: 'muslim', label: 'Muslim', icon: '🕌' },
    { value: 'traditional', label: 'Traditional', icon: '⛩️' },
    { value: 'other', label: 'Other', icon: '🕊️' },
    { value: 'none', label: 'None', icon: '🤷' },
    { value: 'prefer_not_to_say', label: 'Skip/private', icon: '🤐' },
  ]

  const religiosityOptions = [
    { value: 'devout', label: 'Devout', desc: 'Faith shapes my daily routine', icon: '🔥' },
    { value: 'moderate', label: 'Moderate', desc: 'Observe core habits/holidays', icon: '⚖️' },
    { value: 'not_religious', label: 'Not religious', desc: 'Values are secular/non-practicing', icon: '🌊' },
  ]

  const relationshipOptions = [
    { value: 'single', label: 'Single', icon: '👤' },
    { value: 'in_relationship', label: 'Relationship', icon: '💖' },
    { value: 'married', label: 'Married', icon: '💍' },
  ]

  const hobbyOptions = [
    'Gaming 🎮', 'Reading 📚', 'Fitness 🏋️', 'Cooking 🍳', 'Football ⚽', 
    'Music 🎵', 'Coding 💻', 'Art 🎨', 'Movies 🎬', 'Travel ✈️', 
    'Photography 📷', 'Writing ✍️', 'Dancing 💃', 'Anime ⛩️'
  ]

  function set(k: keyof FormData, v: string) {
    setForm(f => ({ ...f, [k]: v }))
  }

  function toggleHobby(hobby: string) {
    setMatchingProfile(prev => {
      const hobbies = prev.hobbies || []
      if (hobbies.includes(hobby)) {
        return { ...prev, hobbies: hobbies.filter(h => h !== hobby) }
      } else {
        return { ...prev, hobbies: [...hobbies, hobby] }
      }
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (unavailable) return
    onSubmit({
      ...form,
      matching_profile: roommate_matching_enabled && category.capacity > 1 ? matchingProfile : null,
    })
  }

  const surveyLabel = 'block text-[14px] font-semibold text-bd-ink'
  const datesChosen = !!form.check_in_date && form.check_out_date > form.check_in_date
  // The same quote the server charges (lib/pricing/rate-overrides.ts):
  // seasonal prices and discounts for the chosen dates.
  const overrides = category.rate_overrides ?? []
  // A property whose own system manages its rooms sends a calendar: only
  // its open nights can be booked, at its prices (checked again on booking).
  const calendar: RoomCalendar | undefined = category.calendar
    ? new Map(category.calendar.map((d) => [d.stay_date, d]))
    : undefined
  const availability = calendar && datesChosen
    ? stayAvailability(calendar, category.rate_unit, form.check_in_date, form.check_out_date)
    : null
  // Without a calendar, ask the server whether a room is free for these
  // dates (by date, including other sites' bookings), as the guest picks them.
  const [serverCheck, setServerCheck] = useState<{ key: string; message: string | null } | null>(null)
  const checkKey = `${category.id}|${form.check_in_date}|${form.check_out_date}`
  useEffect(() => {
    if (calendar || !datesChosen) return
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      const q = new URLSearchParams({ room_type: category.id, check_in: form.check_in_date, check_out: form.check_out_date })
      fetch(`/api/public/${slug}/availability?${q}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => { if (data) setServerCheck({ key: checkKey, message: data.available ? null : data.message }) })
        .catch(() => {})
    }, 350)
    return () => { clearTimeout(timer); ctrl.abort() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkKey, !!calendar, datesChosen, slug])
  const serverUnavailable = !calendar && datesChosen && serverCheck?.key === checkKey ? serverCheck.message : null
  const unavailable = availability && !availability.ok ? unavailableMessage(availability) : serverUnavailable
  const quote = datesChosen && !unavailable
    ? quoteStay({
        baseRate: category.base_rate,
        rateUnit: category.rate_unit,
        categoryId: category.id,
        checkIn: form.check_in_date,
        checkOut: form.check_out_date,
        overrides,
        basePriceOn: calendar ? (date) => calendarPrice(calendar, date) : undefined,
      })
    : null
  const units = quote?.units ?? 0
  // The usual price per unit when every night costs the same; null when the
  // property's calendar prices nights differently.
  const nightlyBases = calendar && quote
    ? stayDates(category.rate_unit, form.check_in_date, form.check_out_date).map((d) => calendarPrice(calendar, d) ?? category.base_rate)
    : null
  const unitPrice = !nightlyBases ? category.base_rate : nightlyBases.every((p) => p === nightlyBases[0]) ? nightlyBases[0] : null
  // Before dates are chosen, the price for the check-in date (or today).
  const startDate = form.check_in_date || todayISO()
  const startOffer = offerOn(calendarPrice(calendar, startDate) ?? category.base_rate, category.id, startDate, overrides)

  /* Phones: room, then the form, then the price summary and the button.
     Wide screens: the form on the left; the room and a summary that stays
     in view on the right. */
  return (
    <form
      onSubmit={handleSubmit}
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-5"
    >
      {/* Selected room summary */}
      <div className="bd-panel p-5 lg:col-start-2 lg:row-start-1">
        <p className="text-[13px] font-semibold text-bd-slate">Selected room</p>
        <p className="mt-1 font-display text-[20px] font-bold leading-snug tracking-[-0.02em] text-bd-ink">{category.name}</p>
        <p className="mt-0.5 text-[15px] tabular-nums text-bd-slate">
          {startOffer.was !== null && (
            <><s><span className="sr-only">usually </span>{formatGHS(startOffer.was)}</s>{' '}</>
          )}
          <span className="font-semibold text-bd-ink">{formatGHS(startOffer.price)}</span>{' '}
          {RATE_LABEL[category.rate_unit] ?? `/ ${category.rate_unit}`}
        </p>
        {startOffer.deal && <DealTag deal={startOffer.deal} className="mt-2" />}
      </div>

      <div className="min-w-0 space-y-5 lg:col-start-1 lg:row-span-2 lg:row-start-1">
        {/* Stay dates */}
        <Section legend="Stay dates">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bk-check-in" className={LABEL}>Check-in date {REQUIRED}</label>
              <input
                id="bk-check-in"
                type="date"
                required
                min={today}
                value={form.check_in_date}
                onChange={e => set('check_in_date', e.target.value)}
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="bk-check-out" className={LABEL}>Check-out date {REQUIRED}</label>
              <input
                id="bk-check-out"
                type="date"
                required
                min={dayAfter(form.check_in_date || today)}
                value={form.check_out_date}
                onChange={e => set('check_out_date', e.target.value)}
                className={FIELD}
              />
            </div>
          </div>
        </Section>

        {/* Personal info */}
        <Section legend="Your details">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bk-first-name" className={LABEL}>First name {REQUIRED}</label>
              <input
                id="bk-first-name"
                type="text"
                required
                maxLength={100}
                autoComplete="given-name"
                value={form.first_name}
                onChange={e => set('first_name', e.target.value)}
                placeholder="Kwame"
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="bk-last-name" className={LABEL}>Last name {REQUIRED}</label>
              <input
                id="bk-last-name"
                type="text"
                required
                maxLength={100}
                autoComplete="family-name"
                value={form.last_name}
                onChange={e => set('last_name', e.target.value)}
                placeholder="Mensah"
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="bk-phone" className={LABEL}>Phone number {REQUIRED}</label>
              <input
                id="bk-phone"
                type="tel"
                required
                minLength={9}
                maxLength={20}
                autoComplete="tel"
                value={form.phone}
                onChange={e => set('phone', e.target.value)}
                placeholder="0244000000"
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="bk-email" className={LABEL}>Email address {OPTIONAL}</label>
              <input
                id="bk-email"
                type="email"
                maxLength={200}
                autoComplete="email"
                value={form.email}
                onChange={e => set('email', e.target.value)}
                placeholder="kwame@example.com"
                className={FIELD}
              />
            </div>
          </div>
        </Section>

        {/* Student info */}
        <Section legend={<>Student info <span className="font-sans text-[14px] font-normal tracking-normal text-bd-slate">(optional)</span></>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bk-institution" className={LABEL}>Institution / University</label>
              <input
                id="bk-institution"
                type="text"
                maxLength={200}
                value={form.institution}
                onChange={e => set('institution', e.target.value)}
                placeholder="University of Ghana"
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="bk-student-id" className={LABEL}>Student ID</label>
              <input
                id="bk-student-id"
                type="text"
                maxLength={50}
                value={form.student_id}
                onChange={e => set('student_id', e.target.value)}
                placeholder="10123456"
                className={FIELD}
              />
            </div>
          </div>
        </Section>

        {/* Identification */}
        <Section legend={<>Identification <span className="font-sans text-[14px] font-normal tracking-normal text-bd-slate">(optional)</span></>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bk-gender" className={LABEL}>Gender</label>
              <select
                id="bk-gender"
                value={form.gender}
                onChange={e => set('gender', e.target.value)}
                className={FIELD}
              >
                <option value="">Select...</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label htmlFor="bk-dob" className={LABEL}>Date of birth</label>
              <input
                id="bk-dob"
                type="date"
                value={form.date_of_birth}
                onChange={e => set('date_of_birth', e.target.value)}
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="bk-id-type" className={LABEL}>ID type</label>
              <select
                id="bk-id-type"
                value={form.national_id_type}
                onChange={e => set('national_id_type', e.target.value)}
                className={FIELD}
              >
                <option value="">Select...</option>
                <option value="ghana_card">Ghana Card</option>
                <option value="passport">Passport</option>
                <option value="voters_id">Voter&apos;s ID</option>
                <option value="nhis">NHIS</option>
              </select>
            </div>
            <div>
              <label htmlFor="bk-id-number" className={LABEL}>ID number</label>
              <input
                id="bk-id-number"
                type="text"
                maxLength={50}
                value={form.national_id_number}
                onChange={e => set('national_id_number', e.target.value)}
                placeholder="GHA-XXXXXXXXX-X"
                className={FIELD}
              />
            </div>
          </div>
        </Section>

        {/* Roommate Matching Questionnaire (Optional) */}
        {roommate_matching_enabled && category.capacity > 1 && (
          <Section
            legend={
              <span className="flex items-start gap-2">
                <UsersRound className="mt-0.5 h-5 w-5 shrink-0 text-bd-ink" aria-hidden="true" />
                <span>
                  Roommate matching survey{' '}
                  <span className="font-sans text-[14px] font-normal tracking-normal text-bd-slate">(optional)</span>
                </span>
              </span>
            }
          >
            <p className="text-[14px] leading-relaxed text-bd-slate">
              Answer these optional lifestyle questions to help us place you in a room with compatible roommates.
            </p>

            <div className="mt-6 space-y-6">
              {/* Cleanliness */}
              <div className="space-y-2.5">
                <label className={surveyLabel}>Cleanliness &amp; tidiness</label>
                <CardSelector
                  options={cleanlinessOptions}
                  value={matchingProfile.cleanliness}
                  onChange={val => setMatchingProfile(p => ({ ...p, cleanliness: val }))}
                />
              </div>

              {/* Sleep Schedule */}
              <div className="space-y-2.5">
                <label className={surveyLabel}>Sleep schedule</label>
                <CardSelector
                  options={sleepOptions}
                  value={matchingProfile.sleep_schedule}
                  onChange={val => setMatchingProfile(p => ({ ...p, sleep_schedule: val as any }))}
                />
              </div>

              {/* Study Preference */}
              <div className="space-y-2.5">
                <label className={surveyLabel}>Study preference</label>
                <CardSelector
                  options={studyOptions}
                  value={matchingProfile.study_preference}
                  onChange={val => setMatchingProfile(p => ({ ...p, study_preference: val as any }))}
                />
              </div>

              {/* Guest Frequency */}
              <div className="space-y-2.5">
                <label className={surveyLabel}>Guest frequency</label>
                <CardSelector
                  options={guestOptions}
                  value={matchingProfile.guest_frequency}
                  onChange={val => setMatchingProfile(p => ({ ...p, guest_frequency: val as any }))}
                />
              </div>

              {/* Noise Tolerance */}
              <div className="space-y-2.5">
                <label className={surveyLabel}>Noise tolerance</label>
                <CardSelector
                  options={noiseOptions}
                  value={matchingProfile.noise_tolerance}
                  onChange={val => setMatchingProfile(p => ({ ...p, noise_tolerance: val }))}
                />
              </div>

              {/* AC & Air Preference */}
              <div className="space-y-2.5">
                <label className={surveyLabel}>Air conditioning preference</label>
                <CardSelector
                  options={acOptions}
                  value={matchingProfile.ac_preference}
                  onChange={val => setMatchingProfile(p => ({ ...p, ac_preference: val as any }))}
                />
              </div>

              <div className="grid gap-6 border-t border-bd-ink/[0.08] pt-6 sm:grid-cols-2">
                {/* Religion */}
                <div className="space-y-2.5">
                  <label className={surveyLabel}>Religion</label>
                  <CompactSelector
                    options={religionOptions}
                    value={matchingProfile.religion}
                    onChange={val => setMatchingProfile(p => ({ ...p, religion: val as any }))}
                  />
                </div>

                {/* Relationship Status */}
                <div className="space-y-2.5">
                  <label className={surveyLabel}>Relationship/marital status</label>
                  <CompactSelector
                    options={relationshipOptions}
                    value={matchingProfile.relationship_status}
                    onChange={val => setMatchingProfile(p => ({ ...p, relationship_status: val as any }))}
                  />
                </div>
              </div>

              {/* Religiosity Level */}
              {matchingProfile.religion && matchingProfile.religion !== 'none' && matchingProfile.religion !== 'prefer_not_to_say' && (
                <div className="space-y-2.5 border-t border-bd-ink/[0.08] pt-6">
                  <label className={surveyLabel}>Level of religiosity</label>
                  <CardSelector
                    options={religiosityOptions}
                    value={matchingProfile.religiosity_level}
                    onChange={val => setMatchingProfile(p => ({ ...p, religiosity_level: val as any }))}
                  />
                </div>
              )}

              {/* Hobbies */}
              <div className="space-y-2.5 border-t border-bd-ink/[0.08] pt-6">
                <label className={surveyLabel}>Hobbies &amp; interests (select multiple)</label>
                <div className="flex flex-wrap gap-2">
                  {hobbyOptions.map(hobby => {
                    const isSelected = matchingProfile.hobbies?.includes(hobby)
                    return (
                      <button
                        key={hobby}
                        type="button"
                        aria-pressed={!!isSelected}
                        onClick={() => toggleHobby(hobby)}
                        className={`bd-chip bd-focus h-11 px-4 ${isSelected ? 'bd-chip-on' : ''}`}
                      >
                        {hobby}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </Section>
        )}

        {/* Notes */}
        <div>
          <label htmlFor="bk-notes" className={LABEL}>Additional notes {OPTIONAL}</label>
          <textarea
            id="bk-notes"
            maxLength={500}
            rows={3}
            value={form.notes}
            onChange={e => set('notes', e.target.value)}
            placeholder="Any special requests or information…"
            className="bd-input resize-none"
          />
        </div>
      </div>

      {/* Price summary and actions — stays in view on wide screens */}
      <div className="bd-card self-start p-5 sm:p-6 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-2">
        <h3 className="font-display text-[18px] font-bold tracking-[-0.02em] text-bd-ink">Price summary</h3>
        <div className="mt-3 text-[15px] tabular-nums" aria-live="polite">
          {quote ? (
            <dl className="space-y-2">
              {quote.discount > 0 ? (
                <>
                  <div className="flex items-baseline justify-between gap-3 text-bd-slate">
                    <dt>{unitCount(units, category.rate_unit)}{unitPrice !== null ? <> × {formatGHS(unitPrice)}</> : ', price varies by night'}</dt>
                    <dd>{formatGHS(quote.baseTotal)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 text-bd-peach-700">
                    <dt className="min-w-0">{quote.applied.map((o) => o.name).join(', ') || 'Special offer'}</dt>
                    <dd className="shrink-0">−{formatGHS(quote.discount)}</dd>
                  </div>
                </>
              ) : quote.total !== quote.baseTotal ? (
                <div className="flex items-baseline justify-between gap-3 text-bd-slate">
                  <dt className="min-w-0">
                    {unitCount(units, category.rate_unit)}, {quote.applied.map((o) => o.name).join(', ')} price
                  </dt>
                  <dd className="shrink-0">{formatGHS(quote.total)}</dd>
                </div>
              ) : (
                <div className="flex items-baseline justify-between gap-3 text-bd-slate">
                  <dt>{unitCount(units, category.rate_unit)}{unitPrice !== null ? <> × {formatGHS(unitPrice)}</> : ', price varies by night'}</dt>
                  <dd>{formatGHS(quote.baseTotal)}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-3 border-t border-bd-ink/[0.08] pt-3">
                <dt className="font-semibold text-bd-ink">Total</dt>
                <dd className="font-display text-[22px] font-bold tracking-[-0.02em] text-bd-ink">
                  {formatGHS(quote.total)}
                </dd>
              </div>
            </dl>
          ) : unavailable ? (
            <p className="text-bd-ink">{unavailable}</p>
          ) : (
            <p className="text-bd-slate">
              {formatGHS(startOffer.price)} {RATE_LABEL[category.rate_unit] ?? `/ ${category.rate_unit}`}. Choose your check-out date to see the total.
            </p>
          )}
        </div>

        {/* How they'll pay — said before they book, so nothing surprises them */}
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-bd-lilac px-4 py-3 text-[14px] leading-snug text-bd-ink">
          {checkoutMode === 'online' ? (
            <>
              <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-bd-violet" aria-hidden="true" />
              <p>
                <span className="font-semibold">Pay online to confirm.</span>{' '}
                Next you&apos;ll go to Paystack&apos;s secure page to pay with Mobile Money, card or bank.
              </p>
            </>
          ) : (
            <>
              <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-bd-violet" aria-hidden="true" />
              <p>
                <span className="font-semibold">Pay at the property.</span>{' '}
                Nothing to pay now: your room is reserved and you pay when you arrive.
              </p>
            </>
          )}
        </div>

        {/* Actions */}
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onBack}
            className="bd-btn-secondary bd-focus shrink-0 px-5"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>
          <button
            type="submit"
            disabled={loading || !!unavailable}
            className="bd-btn-primary bd-focus flex-1 px-5"
          >
            {loading ? (
              <>
                <svg className="h-4 w-4 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
                {checkoutMode === 'online' ? 'Opening payment…' : 'Reserving…'}
              </>
            ) : (
              <>
                {checkoutMode === 'online' ? 'Continue to payment' : 'Reserve room'}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  )
}

/* ── Step 3 — Confirmation ─────────────────────────────────────────────── */

interface BookingResult {
  booking_ref: string
  booking_id: string
  room_type: string
  check_in_date: string
  check_out_date: string
  amount: number
  rate?: number
  units?: number
  rate_unit: string
  /** The stay at the usual price, when a discount applied. */
  was_amount?: number | null
  /** The discount's name, when one applied. */
  offer_name?: string | null
  status: string
  pay_at_hostel: boolean
  /** Online payment was meant to happen but Paystack couldn't start it, so
   *  the room was kept as a pay-at-property reservation. */
  online_payment_failed?: boolean
  payment: {
    authorization_url: string
    reference: string
    amount: number
  } | null
}

export function Confirmation({
  result,
  tenantName,
  hostelPhone,
  embedded = false,
}: {
  result: BookingResult
  tenantName: string
  /** In the booking widget: the Pay button opens Paystack in the whole window. */
  embedded?: boolean
  /** The property's phone, if it has one. */
  hostelPhone: string | null
}) {
  function formatDate(d: string) {
    return new Date(d + 'T00:00:00').toLocaleDateString('en-GH', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    })
  }

  // WhatsApp goes to the property when it has a number; otherwise the
  // share sheet opens so the guest can send the details wherever they like.
  const waNumber = hostelPhone ? hostelPhone.replace(/\D/g, '').replace(/^0/, '233') : ''
  const waText = encodeURIComponent(
    `Hi! I just made a booking at ${tenantName}.\nBooking ref: ${result.booking_ref}\nRoom: ${result.room_type}\nCheck-in: ${formatDate(result.check_in_date)}`
  )

  const canPayOnline = !!result.payment?.authorization_url

  return (
    <div className="mx-auto max-w-xl">
      <div className="text-center">
        {/* Success icon */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-bd-violet-50">
          <Check className="h-8 w-8 text-bd-violet" strokeWidth={2.4} aria-hidden="true" />
        </div>

        <h2 className="mt-5 font-display text-[26px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[32px]">
          {result.pay_at_hostel ? 'Reservation confirmed' : 'Booking received'}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-[16px] leading-relaxed text-bd-slate">
          {result.pay_at_hostel
            ? result.online_payment_failed
              ? 'Online payment isn\'t available right now, so your room is reserved and you pay when you arrive.'
              : 'Your room is reserved — pay in person when you arrive.'
            : canPayOnline
              ? 'Complete payment now to confirm your room. We accept Mobile Money, Card and Bank Transfer.'
              : 'The hostel will contact you to arrange payment and check-in.'}
        </p>
      </div>

      {/* Booking card */}
      <div className="bd-card mt-7 overflow-hidden text-left">
        <div className="bg-bd-lilac px-5 py-4 sm:px-6">
          <p className="text-[13px] font-semibold text-bd-slate">Booking reference</p>
          <p className="mt-0.5 break-all font-display text-[26px] font-bold tracking-[0.02em] text-bd-ink">{result.booking_ref}</p>
        </div>
        <dl className="divide-y divide-bd-ink/[0.08] px-5 text-[15px] sm:px-6">
          <Row label="Room type" value={result.room_type} />
          <Row label="Check-in" value={formatDate(result.check_in_date)} />
          <Row label="Check-out" value={formatDate(result.check_out_date)} />
          <Row
            label="Rate"
            value={`${formatGHS(result.rate ?? result.amount)} ${RATE_LABEL[result.rate_unit] ?? `/ ${result.rate_unit}`}`}
          />
          {result.was_amount != null && result.was_amount > result.amount && (
            <Row
              label={result.offer_name || 'Special offer'}
              value={`−${formatGHS(result.was_amount - result.amount)}`}
            />
          )}
          <Row
            label="Total due"
            value={`${formatGHS(result.amount)}${result.units ? ` (${unitCount(result.units, result.rate_unit)})` : ''}`}
            bold
          />
          <Row
            label="Status"
            value={result.pay_at_hostel ? 'Confirmed' : 'Pending payment'}
            pill
            pillColor={result.pay_at_hostel ? 'bg-bd-success/10 text-bd-success' : 'bg-bd-peach-100 text-bd-ink'}
          />
        </dl>
      </div>

      {/* Online payment CTA */}
      {canPayOnline && (
        <a
          href={result.payment!.authorization_url}
          target={embedded ? '_top' : undefined}
          className="bd-btn-primary bd-focus mt-6 w-full text-[16px]"
        >
          Pay {formatGHS(result.payment!.amount)} now
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </a>
      )}

      {/* Actions */}
      <div className={`flex flex-col gap-3 sm:flex-row ${canPayOnline ? 'mt-3' : 'mt-6'}`}>
        <a
          href={`https://wa.me/${waNumber}?text=${waText}`}
          target="_blank"
          rel="noopener noreferrer"
          className="bd-btn-secondary bd-focus flex-1"
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
          {waNumber ? `Message ${tenantName} on WhatsApp` : 'Share via WhatsApp'}
        </a>
        {hostelPhone && (
          <a
            href={`tel:${hostelPhone.replace(/[^\d+]/g, '')}`}
            className="bd-btn-soft bd-focus flex-1"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            Call {tenantName}
          </a>
        )}
      </div>

      <p className="mt-6 rounded-2xl bg-bd-lilac px-4 py-3 text-center text-[14px] leading-relaxed text-bd-slate">
        Save your booking reference <strong className="font-semibold text-bd-ink">{result.booking_ref}</strong> — you&apos;ll need it at check-in.
      </p>
    </div>
  )
}

function Row({
  label,
  value,
  bold,
  pill,
  pillColor,
}: {
  label: string
  value: string
  bold?: boolean
  pill?: boolean
  pillColor?: string
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="shrink-0 text-bd-slate">{label}</dt>
      {pill ? (
        <dd className={`rounded-full px-3 py-1 text-[13px] font-semibold ${pillColor}`}>{value}</dd>
      ) : (
        <dd className={`text-right tabular-nums ${bold ? 'font-bold text-bd-ink' : 'text-bd-ink'}`}>{value}</dd>
      )}
    </div>
  )
}

/* ── Progress indicator ────────────────────────────────────────────────── */

function Steps({ current }: { current: number }) {
  const steps = ['Choose room', 'Your details', 'Confirmation']
  return (
    <ol className="mb-8 grid grid-cols-3 gap-2 sm:gap-3" aria-label="Booking progress">
      {steps.map((label, i) => {
        const idx = i + 1
        const reached = idx <= current
        const isCurrent = idx === current
        return (
          <li key={idx} aria-current={isCurrent ? 'step' : undefined}>
            <div className={`h-1.5 rounded-full ${reached ? 'bg-bd-violet' : 'bg-bd-ink/10'}`} />
            <p className={`mt-2.5 flex items-center gap-1.5 text-[13px] sm:text-[14px] ${isCurrent ? 'font-semibold text-bd-ink' : 'text-bd-slate'}`}>
              {idx < current && <Check className="h-3.5 w-3.5 shrink-0 text-bd-violet" strokeWidth={2.6} aria-hidden="true" />}
              <span className="hidden sm:inline">Step {idx}: </span>{label}
            </p>
          </li>
        )
      })}
    </ol>
  )
}

/* Calm notices: a word and a tint, never colour alone (DESIGN.md §6). */
const NOTICE = 'mb-6 rounded-2xl px-4 py-3.5 text-[15px] leading-relaxed'

/* ── Main component ────────────────────────────────────────────────────── */

export function BookingFlow({ categories, tenant, initialCategoryId, embedded = false }: BookingFlowProps) {
  const initialCategory = preselectedCategory(categories, initialCategoryId)
  const [step, setStep] = useState<1 | 2 | 3>(initialCategory ? 2 : 1)
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(initialCategory)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<BookingResult | null>(null)
  const [payStatus, setPayStatus] = useState<'success' | 'failed' | 'error' | 'resolution' | 'pending' | null>(null)

  // In the widget, a new step starts at the top of the form.
  useEffect(() => {
    if (embedded) postToWidget({ type: 'top' })
  }, [embedded, step])

  // Read the Paystack result after redirecting back.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search)
    const p = sp.get('pay')
    if (p === 'success' || p === 'failed' || p === 'error' || p === 'resolution' || p === 'pending') {
      setPayStatus(p)
      // Clean URL so banner doesn't reappear on refresh
      const url = new URL(window.location.href)
      url.searchParams.delete('pay')
      window.history.replaceState({}, '', url.toString())
    }
  }, [])

  async function handleSubmit(data: FormData & { matching_profile?: OccupantMatchingProfile | null }) {
    if (!selectedCategory) return
    setLoading(true)
    setError(null)

    try {
      const res = await fetch(`/api/public/${tenant.slug}/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category_id:    selectedCategory.id,
          check_in_date:  data.check_in_date,
          check_out_date: data.check_out_date,
          first_name:     data.first_name,
          last_name:      data.last_name,
          phone:          data.phone,
          email:          data.email || null,
          institution:    data.institution || null,
          student_id:     data.student_id || null,
          gender:             data.gender || null,
          date_of_birth:      data.date_of_birth || null,
          national_id_type:   data.national_id_type || null,
          national_id_number: data.national_id_number || null,
          notes:          data.notes || null,
          matching_profile: data.matching_profile || null,
        }),
      })

      const json = await res.json()

      if (!res.ok) {
        // 422s carry zod fieldErrors ({ field: [message] }) — show the first.
        const fieldMsg = json.error && typeof json.error === 'object'
          ? (Object.values(json.error as Record<string, string[]>).flat()[0] ?? null)
          : null
        const msg = typeof json.error === 'string'
          ? json.error
          : fieldMsg ?? 'Booking failed. Please try again or contact the hostel.'
        setError(msg)
        return
      }

      trackMarketplaceEvent({
        event: 'booking_submitted',
        slug: tenant.slug,
        props: { pay_mode: json.pay_at_hostel ? 'on_arrival' : 'online' },
      })

      // Online payment: straight to Paystack's secure page. Paystack sends
      // the guest back to /book/<slug>?pay=… when they're done. The
      // confirmation (with its own Pay now button) is set first, so the
      // page is right if the navigation is slow or the guest comes back.
      setResult(json)
      setStep(3)
      const payUrl = json.payment?.authorization_url
      if (typeof payUrl === 'string' && payUrl.startsWith('https://')) {
        if (embedded) postToWidget({ type: 'pay', url: payUrl })
        else window.location.assign(payUrl)
        return
      }
    } catch {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  // Back from Paystack with the booking paid: show only the outcome, not
  // the room picker, so nobody thinks they still have to book.
  const paidAndDone = payStatus === 'success' || payStatus === 'resolution'

  return (
    <div>
      {!paidAndDone && <Steps current={step} />}

      {payStatus === 'success' && (
        <div role="status" className={`${NOTICE} bg-bd-success/10 text-bd-ink`}>
          <span className="font-semibold text-bd-success">✓</span> Payment received. Your booking is confirmed — see your inbox/SMS for the receipt.
        </div>
      )}
      {payStatus === 'resolution' && (
        <div role="status" className={`${NOTICE} bg-bd-peach-100 text-bd-ink`}>
          Payment was received after the booking hold expired. The hostel has been notified and will contact you to restore the booking or arrange a refund.
        </div>
      )}
      {payStatus === 'pending' && (
        <div role="status" className={`${NOTICE} bg-bd-peach-100 text-bd-ink`}>
          Your payment is waiting for approval. If you paid by mobile money, approve the prompt on your phone. We confirm your booking by SMS as soon as it goes through, so there is no need to pay again.
        </div>
      )}
      {payStatus === 'failed' && (
        <div role="status" className={`${NOTICE} bg-bd-peach-100 text-bd-ink`}>
          Payment was not completed. Start a new booking or contact the hostel to pay manually.
        </div>
      )}
      {payStatus === 'error' && (
        <div role="alert" className={`${NOTICE} bg-bd-danger/[0.07] text-bd-danger`}>
          Something went wrong while verifying your payment. Please contact the hostel with your booking reference.
        </div>
      )}

      {error && (
        <div role="alert" className={`${NOTICE} bg-bd-danger/[0.07] text-bd-danger`}>
          {error}
        </div>
      )}

      {step === 1 && !paidAndDone && (
        <RoomPicker
          categories={categories}
          businessType={tenant.businessType ?? 'hostel'}
          onSelect={cat => {
            setSelectedCategory(cat)
            setStep(2)
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        />
      )}

      {step === 2 && selectedCategory && (
        <DetailsForm
          category={selectedCategory}
          slug={tenant.slug}
          roommate_matching_enabled={tenant.roommate_matching_enabled ?? false}
          checkoutMode={tenant.checkoutMode ?? 'pay_at_property'}
          loading={loading}
          onBack={() => setStep(1)}
          onSubmit={handleSubmit}
        />
      )}

      {step === 3 && result && (
        <Confirmation
          result={result}
          embedded={embedded}
          tenantName={tenant.name}
          hostelPhone={tenant.contactPhone ?? null}
        />
      )}
    </div>
  )
}
