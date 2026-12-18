'use client'

import { useState, useEffect, useRef } from 'react'
import {
  AlertCircle, Check, ChevronLeft, ChevronRight, Clock, Copy, CreditCard, GraduationCap, IdCard, Info, Lock,
  MessageCircle, MessageSquareText, Phone, Users, UsersRound, Wallet,
} from 'lucide-react'
import { formatDate, formatDateRange, formatMoney } from '@/lib/format'
import { DatePicker } from '@/components/ui/date-picker'
import { amenityLabel } from '@/lib/amenity-icons'
import { Price, DealTag } from '@/components/public/price'
import { offerOn, quoteStay, todayISO, type RateOverride, type RoomOffer } from '@/lib/pricing/rate-overrides'
import { calendarPrice, stayAvailability, stayDates, unavailableMessage, type CalendarDay, type RoomCalendar } from '@/lib/connect/calendar'
import { capacityLabel, roomTypeAvailability, type AvailabilityStatus } from '@/lib/listing-display'
import { GuestStepper } from '@/components/public/guest-stepper'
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

const RATE_LABEL: Record<string, string> = {
  night:    '/ night',
  week:     '/ week',
  month:    '/ month',
  semester: '/ semester',
}

function rateLabel(rateUnit: string) {
  return RATE_LABEL[rateUnit] ?? `/ ${rateUnit}`
}

/** "3 nights", "1 semester" */
function unitCount(units: number, rateUnit: string) {
  return `${units} ${rateUnit}${units === 1 ? '' : 's'}`
}

const TYPE_LABEL: Record<string, string> = {
  single:  'Single room',
  double:  'Double room',
  triple:  'Triple room',
  suite:   'Suite',
  dormitory: 'Dormitory',
}

/* What the room is, said once: "Single room", "Double room · Sleeps up to 2",
   "Dormitory · 4 per room". The kind of room leads; the capacity follows
   only when it adds something (never "1 per room · Single room"). Hostels
   count beds per room, hotels and apartments say who it sleeps
   (capacityLabel, shared with the property page). */
function roomMetaFor(cat: { type: string; capacity: number }, businessType: string): string {
  const typeLabel = cat.type ? (TYPE_LABEL[cat.type] ?? null) : null
  const cap = capacityLabel(cat.capacity, businessType)
  const parts: string[] = []
  if (typeLabel) parts.push(typeLabel)
  if (cap && cap !== typeLabel && !(cat.capacity === 1 && typeLabel)) parts.push(cap)
  return parts.join(' · ')
}

/* Hobby values are saved as they always were ("Gaming 🎮"); only the
   label on screen drops the emoji. */
function hobbyLabel(hobby: string) {
  return hobby.replace(/\s*\p{Extended_Pictographic}[\p{Extended_Pictographic}\u{FE0F}\u{200D}]*\s*$/u, '').trim()
}

/* Actions follow the property's colour (<PropertyTheme>, decision 16). */
/* Disabled: a neutral fill with readable text (not a faded brand colour). */
const PRIMARY = 'prop-btn prop-ring disabled:bg-bd-ink/10 disabled:text-bd-slate disabled:opacity-100'
const SECONDARY = 'bd-btn-secondary prop-ring'

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
    </svg>
  )
}

/* ── Availability ──────────────────────────────────────────────────────── */

/* The same words as the property page (roomTypeAvailability), said calmly:
   no red, no "only N left" (DESIGN.md: calm about money, no fake urgency).
   Fully booked is said once, where the Book button would be. */
function FreeBeds({ status }: { status: AvailabilityStatus | null }) {
  if (!status || status.tone === 'full') return null
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-bd-success">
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
    <ul className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
      {categories.map(cat => {
        const status = roomTypeAvailability(cat, businessType)
        // Same rule as preselectedCategory: no free beds or rooms, no booking.
        const sold = status?.tone === 'full'
        const meta = roomMetaFor(cat, businessType)
        // A room without photos is a compact card instead of an empty
        // picture box, so a phone shows several rooms per screen.
        const hasPhoto = cat.image_urls.length > 0
        const offer = cardOffer(cat)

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

            <div className="flex flex-1 flex-col p-5 sm:p-6">
              <h3 className={`font-display text-[19px] font-bold leading-snug tracking-[-0.02em] ${sold ? 'text-bd-slate' : 'text-bd-ink'}`}>
                {cat.name}
              </h3>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[14px] text-bd-slate">
                {meta && <><Users className="h-4 w-4 shrink-0" aria-hidden="true" /> <span>{meta}</span></>}
                {meta && !sold && status && <span aria-hidden="true">·</span>}
                {!sold && <FreeBeds status={status} />}
              </p>
              {cat.description && (
                <p className="mt-3 line-clamp-2 text-[14px] leading-relaxed text-bd-slate">{cat.description}</p>
              )}
              {cat.amenities.length > 0 && (
                <p className="mt-3 text-[14px] leading-relaxed text-bd-ink/80">
                  {cat.amenities.slice(0, 4).map(amenityLabel).join(' · ')}
                  {cat.amenities.length > 4 && <span className="text-bd-slate"> · +{cat.amenities.length - 4} more</span>}
                </p>
              )}

              <div className="mt-auto pt-5">
                <div className="flex items-center justify-between gap-3 border-t border-bd-ink/[0.08] pt-4">
                  <div className="min-w-0">
                    <Price amount={offer.price} was={offer.was} unit={cat.rate_unit} size="lg" />
                    {offer.deal && <DealTag deal={offer.deal} className="mt-1.5" />}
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
                      className={`${PRIMARY} shrink-0 px-6`}
                    >
                      Book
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

/* Shared field styles: 16 px text so phones don't zoom (DESIGN.md §7);
   the focus ring follows the property's colour. */
const FIELD = 'bd-input min-h-[48px] focus:ring-prop-text'
const SELECT = 'bd-select focus:ring-prop-text'
/* The calendar date field, sized and coloured like the other public fields;
   dates read "18 Dec 2026" whatever the phone's language. */
const DATE_FIELD =
  'h-12 md:h-12 rounded-2xl border-bd-ink/25 px-4 text-[16px] md:text-[16px] text-bd-ink hover:border-bd-ink/40 focus:border-prop-text focus:ring-prop-text/20'

/* The browser's own required/min check for a calendar field, exactly as the
   date input it replaces had: an invisible date input carrying the value. */
function DateRule({ value, min }: { value: string; min: string }) {
  return (
    <input
      type="date"
      required
      min={min}
      value={value}
      onChange={() => {}}
      tabIndex={-1}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-full opacity-0"
    />
  )
}
const LABEL = 'mb-1.5 block text-[14px] font-semibold text-bd-ink'
const OPTIONAL = <span className="font-normal text-bd-slate">(optional)</span>
const REQUIRED = <span className="text-bd-danger" aria-hidden="true">*</span>

/* A part of the form: a heading and its fields, divided by a hairline. */
function Section({
  title,
  description,
  children,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="float-left w-full">
        <span className="block font-display text-[19px] font-bold tracking-[-0.02em] text-bd-ink">{title}</span>
        {description && <span className="mt-1 block text-[14px] leading-relaxed text-bd-slate">{description}</span>}
      </legend>
      <div className="clear-both pt-4">{children}</div>
    </fieldset>
  )
}

/* An optional part of the form, folded away so the required fields come
   first (the fields keep their values when folded). */
function OptionalPart({
  title,
  hint,
  icon: Icon,
  defaultOpen = false,
  children,
}: {
  title: string
  hint: string
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  return (
    <details className="bd-accordion" open={defaultOpen || undefined}>
      <summary className="prop-ring rounded-lg">
        <span className="flex min-w-0 items-start gap-3">
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-bd-slate" aria-hidden />
          <span className="min-w-0">
            <span className="block">
              {title} <span className="font-normal text-bd-slate">(optional)</span>
            </span>
            <span className="mt-0.5 block text-[14px] font-normal leading-snug text-bd-slate">{hint}</span>
          </span>
        </span>
      </summary>
      <div className="pb-6 pt-1">{children}</div>
    </details>
  )
}

/* One question of the roommate survey: answers as selectable rows.
   Choosing the selected answer again clears it, as before. */
function CardSelector<T extends string | number>({
  labelId,
  options,
  value,
  onChange,
}: {
  labelId: string
  options: { value: T; label: string; desc?: string }[]
  value: T | null
  onChange: (val: T) => void
}) {
  const cols = options.length === 3 ? 'sm:grid-cols-3' : ''
  return (
    <div role="group" aria-labelledby={labelId} className={`grid gap-2 ${cols}`}>
      {options.map(opt => {
        const isSelected = value === opt.value
        return (
          <button
            key={String(opt.value)}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(opt.value === value ? null as any : opt.value)}
            className={`prop-ring flex min-h-[48px] items-start gap-3 rounded-2xl px-4 py-3 text-left transition-colors motion-reduce:transition-none ${
              isSelected
                ? 'bg-prop-soft ring-2 ring-inset ring-prop-text'
                : 'bg-white ring-1 ring-inset ring-bd-ink/15 hover:bg-bd-lilac/60'
            }`}
          >
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                isSelected ? 'bg-prop text-prop-ink' : 'ring-1 ring-inset ring-bd-ink/25'
              }`}
              aria-hidden="true"
            >
              {isSelected && <Check className="h-3 w-3" strokeWidth={3} />}
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold leading-snug text-bd-ink">{opt.label}</span>
              {opt.desc && <span className="mt-0.5 block text-[13px] leading-snug text-bd-slate">{opt.desc}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}

const CHIP = 'bd-chip prop-ring h-11 px-4'
const CHIP_ON = '!bg-prop !text-prop-ink'

function CompactSelector<T extends string | number>({
  labelId,
  options,
  value,
  onChange,
}: {
  labelId: string
  options: { value: T; label: string }[]
  value: T | null
  onChange: (val: T) => void
}) {
  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-2">
      {options.map(opt => {
        const isSelected = value === opt.value
        return (
          <button
            key={String(opt.value)}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(opt.value === value ? null as any : opt.value)}
            className={`${CHIP} ${isSelected ? CHIP_ON : 'bg-white ring-1 ring-inset ring-bd-ink/15 hover:bg-bd-lilac'}`}
          >
            {isSelected && <Check className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />}
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

function Question({ id, label, children, divided = false }: { id: string; label: string; children: React.ReactNode; divided?: boolean }) {
  return (
    <div className={`space-y-2.5 ${divided ? 'border-t border-bd-ink/[0.08] pt-6' : ''}`}>
      <p id={id} className="text-[15px] font-semibold text-bd-ink">{label}</p>
      {children}
    </div>
  )
}

function DetailsForm({
  category,
  roommate_matching_enabled,
  checkoutMode,
  businessType,
  embedded,
  error,
  onBack,
  onSubmit,
  loading,
  slug,
}: {
  category: Category
  slug: string
  roommate_matching_enabled: boolean
  checkoutMode: 'online' | 'pay_at_property'
  businessType: string
  embedded: boolean
  error: string | null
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
    { value: 1, label: 'Casual', desc: 'Relaxed about tidy spaces' },
    { value: 2, label: 'Moderate', desc: 'Tidy but not obsessed' },
    { value: 3, label: 'Clean', desc: 'Keep things organized' },
    { value: 4, label: 'Very neat', desc: 'Regular cleaning schedule' },
    { value: 5, label: 'Spotless', desc: 'Highly organized/meticulous' },
  ]

  const sleepOptions = [
    { value: 'early_bird', label: 'Early bird', desc: 'Sleep early, wake up early' },
    { value: 'night_owl', label: 'Night owl', desc: 'Sleep late, wake up late' },
    { value: 'flexible', label: 'Flexible', desc: 'Varies day-to-day' },
  ]

  const studyOptions = [
    { value: 'in_room_quiet', label: 'Quiet room', desc: 'Need silence in room' },
    { value: 'in_room_background_noise', label: 'Some noise is fine', desc: 'Fine with normal noise' },
    { value: 'library', label: 'Library or desk', desc: 'Usually study elsewhere' },
  ]

  const guestOptions = [
    { value: 'none', label: 'No guests', desc: 'Prefer a guest-free room' },
    { value: 'rare', label: 'Occasional', desc: 'Rare/short visits only' },
    { value: 'frequent', label: 'Frequent', desc: 'Host friends/study groups' },
  ]

  const noiseOptions = [
    { value: 1, label: 'Silent', desc: 'Need absolute quiet to rest' },
    { value: 2, label: 'Low noise', desc: 'Can handle quiet talk' },
    { value: 3, label: 'Moderate', desc: 'Average noise levels' },
    { value: 4, label: 'Loud', desc: 'Can handle active room' },
    { value: 5, label: 'Heavy', desc: 'Can sleep through anything' },
  ]

  const acOptions = [
    { value: 'ac_cold', label: 'Cold AC', desc: 'AC running cold preferred' },
    { value: 'fan_only', label: 'Fan only', desc: 'Prefer fan or natural breeze' },
    { value: 'no_preference', label: 'No preference', desc: 'Either is perfectly fine' },
  ]

  const religionOptions = [
    { value: 'christian', label: 'Christian' },
    { value: 'muslim', label: 'Muslim' },
    { value: 'traditional', label: 'Traditional' },
    { value: 'other', label: 'Other' },
    { value: 'none', label: 'None' },
    { value: 'prefer_not_to_say', label: 'Prefer not to say' },
  ]

  const religiosityOptions = [
    { value: 'devout', label: 'Devout', desc: 'Faith shapes my daily routine' },
    { value: 'moderate', label: 'Moderate', desc: 'Observe core habits/holidays' },
    { value: 'not_religious', label: 'Not religious', desc: 'Values are secular/non-practicing' },
  ]

  const relationshipOptions = [
    { value: 'single', label: 'Single' },
    { value: 'in_relationship', label: 'In a relationship' },
    { value: 'married', label: 'Married' },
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

  // A failed booking is said next to the button that was pressed.
  const errorRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [error])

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

  const roomMeta = roomMetaFor(category, businessType)
  // A semester is billed as one unit whatever the check-out date
  // (lib/bookings/stay-pricing.ts billableUnits), so its total is known
  // as soon as the check-in date is.
  const isSemester = category.rate_unit === 'semester'
  const submitLabel = checkoutMode === 'online' ? 'Continue to payment' : 'Reserve room'
  const loadingLabel = checkoutMode === 'online' ? 'Opening payment…' : 'Reserving…'
  const showSurvey = roommate_matching_enabled && category.capacity > 1
  const isHostel = businessType === 'hostel'

  const submitContent = loading ? (
    <><Spinner />{loadingLabel}</>
  ) : (
    <>{submitLabel}<ChevronRight className="h-4 w-4" aria-hidden="true" /></>
  )

  /* The usual price for the room, with today's offer. */
  const roomPrice = (
    <p className="text-[15px] text-bd-slate">
      {startOffer.was !== null && (
        <><s className="bd-num"><span className="sr-only">usually </span>{formatMoney(startOffer.was)}</s>{' '}</>
      )}
      <span className="bd-num font-semibold text-bd-ink">{formatMoney(startOffer.price)}</span>{' '}
      {rateLabel(category.rate_unit)}
    </p>
  )

  /* Phones: the room, the form, then the price summary; the total and the
     button stay in a bar at the bottom of the screen. Wide screens: the
     form on the left; the room, the summary and the button stay in view
     on the right. */
  return (
    <form
      onSubmit={handleSubmit}
      className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12"
    >
      <div className="min-w-0">
        {/* The room, on phones (on wide screens it heads the summary) */}
        <div className="mb-8 flex items-center justify-between gap-4 rounded-[20px] bg-bd-lilac px-4 py-3.5 lg:hidden">
          <div className="min-w-0">
            <p className="truncate font-display text-[17px] font-bold tracking-[-0.015em] text-bd-ink">{category.name}</p>
            {roomPrice}
          </div>
          <button type="button" onClick={onBack} className="bd-btn-secondary bd-btn-sm prop-ring shrink-0">
            Change
          </button>
        </div>

        <p className="mb-6 text-[14px] text-bd-slate">Fields marked <span className="text-bd-danger" aria-hidden="true">*</span><span className="sr-only">with an asterisk</span> are required.</p>
        <div className="space-y-8">
          <Section title="Your stay">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div className="min-w-0">
                <label htmlFor="bk-check-in" className={LABEL}>Check-in {REQUIRED}</label>
                <div className="relative">
                  <DatePicker
                    id="bk-check-in"
                    required
                    min={today}
                    value={form.check_in_date}
                    onValueChange={v => set('check_in_date', v)}
                    placeholder="Add date"
                    className={DATE_FIELD}
                  />
                  <DateRule value={form.check_in_date} min={today} />
                </div>
              </div>
              <div className="min-w-0">
                <label htmlFor="bk-check-out" className={LABEL}>Check-out {REQUIRED}</label>
                <div className="relative">
                  <DatePicker
                    id="bk-check-out"
                    required
                    min={dayAfter(form.check_in_date || today)}
                    value={form.check_out_date}
                    onValueChange={v => set('check_out_date', v)}
                    placeholder="Add date"
                    className={DATE_FIELD}
                  />
                  <DateRule value={form.check_out_date} min={dayAfter(form.check_in_date || today)} />
                </div>
              </div>
            </div>
            {isSemester && !unavailable && (
              <p className="mt-3 text-[14px] leading-snug text-bd-slate">
                The price is for one semester. A semester runs about 4 months; pick your move-out date.
              </p>
            )}
            {unavailable && (
              <p role="status" className="mt-3 flex items-start gap-2 rounded-2xl bg-bd-peach-100 px-4 py-3 text-[14px] leading-snug text-bd-ink">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {unavailable}
              </p>
            )}
          </Section>

          <div className="border-t border-bd-ink/[0.08]" />

          <Section title="Who's staying" description="The property uses these to hold your room and reach you.">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div className="min-w-0">
                <label htmlFor="bk-first-name" className={LABEL}>First name {REQUIRED}</label>
                <input
                  id="bk-first-name"
                  type="text"
                  required
                  maxLength={100}
                  autoComplete="given-name"
                  value={form.first_name}
                  onChange={e => set('first_name', e.target.value)}
                  placeholder="e.g. Kwame"
                  className={FIELD}
                />
              </div>
              <div className="min-w-0">
                <label htmlFor="bk-last-name" className={LABEL}>Last name {REQUIRED}</label>
                <input
                  id="bk-last-name"
                  type="text"
                  required
                  maxLength={100}
                  autoComplete="family-name"
                  value={form.last_name}
                  onChange={e => set('last_name', e.target.value)}
                  placeholder="e.g. Mensah"
                  className={FIELD}
                />
              </div>
              <div className="col-span-2 min-w-0 sm:col-span-1">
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
                  placeholder="e.g. 024 400 0000"
                  className={FIELD}
                />
              </div>
              <div className="col-span-2 min-w-0 sm:col-span-1">
                <label htmlFor="bk-email" className={LABEL}>Email {OPTIONAL}</label>
                <input
                  id="bk-email"
                  type="email"
                  maxLength={200}
                  autoComplete="email"
                  value={form.email}
                  onChange={e => set('email', e.target.value)}
                  placeholder="e.g. kwame@example.com"
                  className={FIELD}
                />
              </div>
            </div>
          </Section>

          {/* Optional parts, folded so the required fields come first */}
          <div className="border-t border-bd-ink/10">
            <OptionalPart
              title="Student details"
              hint="Your university and student ID"
              icon={GraduationCap}
              defaultOpen={isHostel}
            >
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                <div className="min-w-0">
                  <label htmlFor="bk-institution" className={LABEL}>Institution or university</label>
                  <input
                    id="bk-institution"
                    type="text"
                    maxLength={200}
                    value={form.institution}
                    onChange={e => set('institution', e.target.value)}
                    placeholder="e.g. University of Ghana"
                    className={FIELD}
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor="bk-student-id" className={LABEL}>Student ID</label>
                  <input
                    id="bk-student-id"
                    type="text"
                    maxLength={50}
                    value={form.student_id}
                    onChange={e => set('student_id', e.target.value)}
                    placeholder="e.g. 10123456"
                    className={FIELD}
                  />
                </div>
              </div>
            </OptionalPart>

            <OptionalPart
              title="Identification"
              hint="Gender, date of birth and an ID, to speed up check-in"
              icon={IdCard}
            >
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                <div className="min-w-0">
                  <label htmlFor="bk-gender" className={LABEL}>Gender</label>
                  <select
                    id="bk-gender"
                    value={form.gender}
                    onChange={e => set('gender', e.target.value)}
                    className={SELECT}
                  >
                    <option value="">Select…</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="prefer_not_to_say">Prefer not to say</option>
                  </select>
                </div>
                <div className="min-w-0">
                  <label htmlFor="bk-dob" className={LABEL}>Date of birth</label>
                  <input
                    id="bk-dob"
                    type="date"
                    value={form.date_of_birth}
                    onChange={e => set('date_of_birth', e.target.value)}
                    className={FIELD}
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor="bk-id-type" className={LABEL}>ID type</label>
                  <select
                    id="bk-id-type"
                    value={form.national_id_type}
                    onChange={e => set('national_id_type', e.target.value)}
                    className={SELECT}
                  >
                    <option value="">Select…</option>
                    <option value="ghana_card">Ghana Card</option>
                    <option value="passport">Passport</option>
                    <option value="voters_id">Voter&apos;s ID</option>
                    <option value="nhis">NHIS</option>
                  </select>
                </div>
                <div className="min-w-0">
                  <label htmlFor="bk-id-number" className={LABEL}>ID number</label>
                  <input
                    id="bk-id-number"
                    type="text"
                    maxLength={50}
                    value={form.national_id_number}
                    onChange={e => set('national_id_number', e.target.value)}
                    placeholder="e.g. GHA-123456789-0"
                    className={FIELD}
                  />
                </div>
              </div>
            </OptionalPart>

            {showSurvey && (
              <OptionalPart
                title="Help us match you with a roommate"
                hint="A few questions about sleep, study and noise"
                icon={UsersRound}
              >
                <div className="space-y-6">
                  <Question id="mq-clean" label="Cleanliness and tidiness">
                    <CardSelector
                      labelId="mq-clean"
                      options={cleanlinessOptions}
                      value={matchingProfile.cleanliness}
                      onChange={val => setMatchingProfile(p => ({ ...p, cleanliness: val }))}
                    />
                  </Question>

                  <Question id="mq-sleep" label="Sleep schedule">
                    <CardSelector
                      labelId="mq-sleep"
                      options={sleepOptions}
                      value={matchingProfile.sleep_schedule}
                      onChange={val => setMatchingProfile(p => ({ ...p, sleep_schedule: val as any }))}
                    />
                  </Question>

                  <Question id="mq-study" label="Studying">
                    <CardSelector
                      labelId="mq-study"
                      options={studyOptions}
                      value={matchingProfile.study_preference}
                      onChange={val => setMatchingProfile(p => ({ ...p, study_preference: val as any }))}
                    />
                  </Question>

                  <Question id="mq-guests" label="Guests in the room">
                    <CardSelector
                      labelId="mq-guests"
                      options={guestOptions}
                      value={matchingProfile.guest_frequency}
                      onChange={val => setMatchingProfile(p => ({ ...p, guest_frequency: val as any }))}
                    />
                  </Question>

                  <Question id="mq-noise" label="Noise you can sleep through">
                    <CardSelector
                      labelId="mq-noise"
                      options={noiseOptions}
                      value={matchingProfile.noise_tolerance}
                      onChange={val => setMatchingProfile(p => ({ ...p, noise_tolerance: val }))}
                    />
                  </Question>

                  <Question id="mq-ac" label="Air conditioning">
                    <CardSelector
                      labelId="mq-ac"
                      options={acOptions}
                      value={matchingProfile.ac_preference}
                      onChange={val => setMatchingProfile(p => ({ ...p, ac_preference: val as any }))}
                    />
                  </Question>

                  <Question id="mq-religion" label="Religion" divided>
                    <CompactSelector
                      labelId="mq-religion"
                      options={religionOptions}
                      value={matchingProfile.religion}
                      onChange={val => setMatchingProfile(p => ({ ...p, religion: val as any }))}
                    />
                  </Question>

                  {matchingProfile.religion && matchingProfile.religion !== 'none' && matchingProfile.religion !== 'prefer_not_to_say' && (
                    <Question id="mq-religiosity" label="How religious are you?">
                      <CardSelector
                        labelId="mq-religiosity"
                        options={religiosityOptions}
                        value={matchingProfile.religiosity_level}
                        onChange={val => setMatchingProfile(p => ({ ...p, religiosity_level: val as any }))}
                      />
                    </Question>
                  )}

                  <Question id="mq-relationship" label="Relationship status">
                    <CompactSelector
                      labelId="mq-relationship"
                      options={relationshipOptions}
                      value={matchingProfile.relationship_status}
                      onChange={val => setMatchingProfile(p => ({ ...p, relationship_status: val as any }))}
                    />
                  </Question>

                  <Question id="mq-hobbies" label="Hobbies and interests (choose any)" divided>
                    <div role="group" aria-labelledby="mq-hobbies" className="flex flex-wrap gap-2">
                      {hobbyOptions.map(hobby => {
                        const isSelected = matchingProfile.hobbies?.includes(hobby)
                        return (
                          <button
                            key={hobby}
                            type="button"
                            aria-pressed={!!isSelected}
                            onClick={() => toggleHobby(hobby)}
                            className={`${CHIP} ${isSelected ? CHIP_ON : 'bg-white ring-1 ring-inset ring-bd-ink/15 hover:bg-bd-lilac'}`}
                          >
                            {isSelected && <Check className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />}
                            {hobbyLabel(hobby)}
                          </button>
                        )
                      })}
                    </div>
                  </Question>
                </div>
              </OptionalPart>
            )}

            <OptionalPart
              title="A note for the property"
              hint="Arrival time, special requests or anything else"
              icon={MessageSquareText}
            >
              <label htmlFor="bk-notes" className="sr-only">Note for the property</label>
              <textarea
                id="bk-notes"
                maxLength={500}
                rows={3}
                value={form.notes}
                onChange={e => set('notes', e.target.value)}
                placeholder="e.g. Arriving around 6 pm"
                className="bd-input resize-none focus:ring-prop-text"
              />
            </OptionalPart>
          </div>
        </div>
      </div>

      {/* Your booking — stays in view on wide screens */}
      <aside aria-label="Your booking" className="min-w-0 self-start lg:sticky lg:top-24">
        <div className="bd-card bd-float overflow-hidden">
          {/* The room (wide screens; phones show it above the form) */}
          <div className="hidden items-start gap-4 border-b border-bd-ink/[0.08] p-6 lg:flex">
            {category.image_urls[0] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={category.image_urls[0]} alt="" className="h-16 w-16 shrink-0 rounded-xl bg-bd-lilac object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-display text-[18px] font-bold leading-snug tracking-[-0.015em] text-bd-ink">{category.name}</p>
              <p className="mt-0.5 text-[14px] text-bd-slate">{roomMeta}</p>
              <div className="mt-1.5">{roomPrice}</div>
              {startOffer.deal && <DealTag deal={startOffer.deal} className="mt-2" />}
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <h3 className="font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">Price summary</h3>
            <dl className="mt-3 space-y-2 text-[15px]">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-bd-slate">Dates</dt>
                <dd className="text-right text-bd-ink">
                  {datesChosen ? formatDateRange(form.check_in_date, form.check_out_date) : form.check_in_date ? `From ${formatDate(form.check_in_date)}` : 'Not chosen yet'}
                </dd>
              </div>
            </dl>
            <div className="mt-2 text-[15px]" aria-live="polite">
              {quote ? (
                <dl className="space-y-2">
                  {quote.discount > 0 ? (
                    <>
                      <div className="flex items-baseline justify-between gap-3 text-bd-slate">
                        <dt>{unitCount(units, category.rate_unit)}{unitPrice !== null ? <> × {formatMoney(unitPrice)}</> : ', price varies by night'}</dt>
                        <dd className="bd-num shrink-0">{formatMoney(quote.baseTotal)}</dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-3 text-bd-peach-700">
                        <dt className="min-w-0">{quote.applied.map((o) => o.name).join(', ') || 'Special offer'}</dt>
                        <dd className="bd-num shrink-0">{formatMoney(-quote.discount)}</dd>
                      </div>
                    </>
                  ) : quote.total !== quote.baseTotal ? (
                    <div className="flex items-baseline justify-between gap-3 text-bd-slate">
                      <dt className="min-w-0">
                        {unitCount(units, category.rate_unit)}, {quote.applied.map((o) => o.name).join(', ')} price
                      </dt>
                      <dd className="bd-num shrink-0">{formatMoney(quote.total)}</dd>
                    </div>
                  ) : (
                    <div className="flex items-baseline justify-between gap-3 text-bd-slate">
                      <dt>{unitCount(units, category.rate_unit)}{unitPrice !== null ? <> × {formatMoney(unitPrice)}</> : ', price varies by night'}</dt>
                      <dd className="bd-num shrink-0">{formatMoney(quote.baseTotal)}</dd>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between gap-3 border-t border-bd-ink/[0.08] pt-3">
                    <dt className="font-semibold text-bd-ink">Total</dt>
                    <dd className="bd-num font-display text-[22px] font-bold tracking-[-0.02em] text-bd-ink">
                      {formatMoney(quote.total)}
                    </dd>
                  </div>
                </dl>
              ) : unavailable ? (
                <p className="text-bd-ink">{unavailable}</p>
              ) : isSemester ? (
                <dl className="space-y-2">
                  <div className="flex items-baseline justify-between gap-3 text-bd-slate">
                    <dt>1 semester</dt>
                    <dd className="bd-num shrink-0">{formatMoney(startOffer.price)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 border-t border-bd-ink/[0.08] pt-3">
                    <dt className="font-semibold text-bd-ink">Total</dt>
                    <dd className="bd-num font-display text-[22px] font-bold tracking-[-0.02em] text-bd-ink">{formatMoney(startOffer.price)}</dd>
                  </div>
                </dl>
              ) : (
                <p className="text-bd-slate">
                  Choose your check-out date to see the total.
                </p>
              )}
            </div>

            {/* How they'll pay — said before they book, so nothing surprises them */}
            <div className="mt-5 flex items-start gap-3 rounded-2xl bg-bd-lilac px-4 py-3.5 text-[14px] leading-snug text-bd-ink">
              {checkoutMode === 'online' ? (
                <>
                  <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-prop-text" aria-hidden="true" />
                  <p>
                    <span className="font-semibold">Pay online to confirm.</span>{' '}
                    Next you&apos;ll pay on Paystack&apos;s secure page with Mobile Money, card or bank transfer. We hold your room for 30 minutes while you pay.
                  </p>
                </>
              ) : (
                <>
                  <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-prop-text" aria-hidden="true" />
                  <p>
                    <span className="font-semibold">Pay at the property.</span>{' '}
                    Nothing to pay now: your booking is confirmed straight away and you pay when you arrive.
                  </p>
                </>
              )}
            </div>

            {error && (
              <div ref={errorRef} role="alert" className="mt-4 flex items-start gap-2 rounded-2xl bg-bd-danger/[0.07] px-4 py-3 text-[14px] leading-snug text-bd-danger">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {error}
              </div>
            )}

            {/* Actions: here on wide screens (and in the booking widget) */}
            <div className={`mt-5 flex-col gap-2 ${embedded ? 'flex' : 'hidden lg:flex'}`}>
              <button type="submit" disabled={loading || !!unavailable} className={`${PRIMARY} w-full whitespace-nowrap`}>
                {submitContent}
              </button>
              {unavailable && !loading && (
                <p className="text-center text-[14px] text-bd-slate">Pick other dates or another room to continue.</p>
              )}
              <button type="button" onClick={onBack} className="prop-ring inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold text-bd-slate transition-colors hover:text-bd-ink">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Choose a different room
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Phones: the total and the button stay at the bottom of the screen */}
      {!embedded && (
        <>
          <div className="h-16 lg:hidden" aria-hidden="true" />
          <div className="bd-mobile-bar lg:hidden" data-sticky-footer>
            <div className="min-w-0 flex-1">
              {quote || (isSemester && !unavailable) ? (
                <>
                  <p className="truncate text-[13px] text-bd-slate">Total · {quote ? unitCount(units, category.rate_unit) : '1 semester'}</p>
                  <p className="bd-num truncate text-[18px] font-bold leading-tight text-bd-ink">{formatMoney(quote ? quote.total : startOffer.price)}</p>
                </>
              ) : (
                <>
                  <p className="truncate text-[13px] text-bd-slate">{unavailable ? 'Not available' : `Price per ${category.rate_unit}`}</p>
                  <p className="bd-num truncate text-[17px] font-bold leading-tight text-bd-ink">
                    {formatMoney(startOffer.price)}
                  </p>
                </>
              )}
            </div>
            <button type="submit" disabled={loading || !!unavailable} className={`${PRIMARY} shrink-0 whitespace-nowrap px-4 sm:px-6`}>
              {submitContent}
            </button>
          </div>
        </>
      )}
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
  headingId,
}: {
  result: BookingResult
  tenantName: string
  /** In the booking widget: the Pay button opens Paystack in the whole window. */
  embedded?: boolean
  /** The property's phone, if it has one. */
  hostelPhone: string | null
  /** id for the heading, so the booking section can be labelled by it. */
  headingId?: string
}) {
  // The date as written in the WhatsApp message (unchanged).
  function messageDate(d: string) {
    return new Date(d + 'T00:00:00').toLocaleDateString('en-GH', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    })
  }

  // WhatsApp goes to the property when it has a number; otherwise the
  // share sheet opens so the guest can send the details wherever they like.
  const waNumber = hostelPhone ? hostelPhone.replace(/\D/g, '').replace(/^0/, '233') : ''
  const waText = encodeURIComponent(
    `Hi! I just made a booking at ${tenantName}.\nBooking ref: ${result.booking_ref}\nRoom: ${result.room_type}\nCheck-in: ${messageDate(result.check_in_date)}`
  )

  const canPayOnline = !!result.payment?.authorization_url
  const confirmed = result.pay_at_hostel

  return (
    <div className="mx-auto max-w-xl">
      <div className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-prop-soft">
          {confirmed || !canPayOnline
            ? <Check className="h-7 w-7 text-prop-text" strokeWidth={2.4} aria-hidden="true" />
            : <CreditCard className="h-7 w-7 text-prop-text" strokeWidth={2} aria-hidden="true" />}
        </div>

        <h2 id={headingId} className="mt-5 font-display text-[28px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[34px]">
          {confirmed ? 'Reservation confirmed' : 'Booking received'}
        </h2>
        <p className="mx-auto mt-2.5 max-w-md text-[16px] leading-relaxed text-bd-slate [text-wrap:pretty]">
          {confirmed
            ? result.online_payment_failed
              ? 'Online payment isn\'t available right now, so your room is reserved and you pay when you arrive.'
              : 'Your booking is confirmed; pay in person when you arrive.'
            : canPayOnline
              ? 'Waiting for payment. Your room is held for 30 minutes; pay now with Mobile Money, card or bank transfer to confirm it.'
              : 'Waiting for payment. Call or message the property to arrange how to pay.'}
        </p>
      </div>

      {/* The receipt */}
      <div className="bd-card mt-8 overflow-hidden text-left">
        <div className="flex flex-col-reverse items-start gap-3 border-b border-dashed border-bd-ink/15 px-5 py-5 sm:flex-row sm:justify-between sm:gap-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-bd-slate">Booking reference</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="font-display text-[24px] font-bold tracking-[0.01em] text-bd-ink [overflow-wrap:anywhere]">{result.booking_ref}</p>
              <CopyRef value={result.booking_ref} />
            </div>
          </div>
          <span className={`bd-badge bd-badge-md shrink-0 sm:mt-1 ${confirmed ? 'bd-badge-success' : 'bd-badge-peach'}`}>
            {confirmed ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Clock className="h-3.5 w-3.5" aria-hidden="true" />}
            {confirmed ? 'Confirmed' : 'Waiting for payment'}
          </span>
        </div>
        <dl className="divide-y divide-bd-ink/[0.06] px-5 text-[15px] sm:px-6">
          <Row label="Property" value={tenantName} />
          <Row label="Room" value={result.room_type} />
          <Row label="Check-in" value={formatDate(result.check_in_date, 'long')} />
          <Row label="Check-out" value={formatDate(result.check_out_date, 'long')} />
          <Row
            label="Rate"
            value={`${formatMoney(result.rate ?? result.amount)} ${rateLabel(result.rate_unit)}`}
            money
          />
          {result.was_amount != null && result.was_amount > result.amount && (
            <Row
              label={result.offer_name || 'Special offer'}
              value={formatMoney(-(result.was_amount - result.amount))}
              money
            />
          )}
        </dl>
        <div className="flex items-baseline justify-between gap-4 bg-bd-lilac/60 px-5 py-4 sm:px-6">
          <p className="font-semibold text-bd-ink">
            Total due
            {result.units ? <span className="block text-[14px] font-normal text-bd-slate">{unitCount(result.units, result.rate_unit)}</span> : null}
          </p>
          <p className="bd-num font-display text-[22px] font-bold tracking-[-0.02em] text-bd-ink">{formatMoney(result.amount)}</p>
        </div>
      </div>

      {/* Online payment */}
      {canPayOnline && (
        <a
          href={result.payment!.authorization_url}
          target={embedded ? '_top' : undefined}
          className={`${PRIMARY} mt-6 w-full text-[16px]`}
        >
          <Lock className="h-4 w-4" aria-hidden="true" />
          Pay {formatMoney(result.payment!.amount)} now
        </a>
      )}

      {/* Reach the property */}
      <div className={`grid gap-3 ${canPayOnline ? 'mt-3' : 'mt-6'}`}>
        <a
          href={`https://wa.me/${waNumber}?text=${waText}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`${SECONDARY} min-w-0 py-2.5`}
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {waNumber ? (
            <>
              <span className="whitespace-nowrap" aria-hidden="true">Message on WhatsApp</span>
              <span className="sr-only">{`Message ${tenantName} on WhatsApp`}</span>
            </>
          ) : (
            <span className="whitespace-nowrap">Share via WhatsApp</span>
          )}
        </a>
        {hostelPhone && (
          <a
            href={`tel:${hostelPhone.replace(/[^\d+]/g, '')}`}
            className={`${SECONDARY} min-w-0 py-2.5`}
          >
            <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">Call {tenantName}</span>
          </a>
        )}
      </div>

      <p className="mt-6 text-center text-[14px] leading-relaxed text-bd-slate">
        Keep your booking reference <strong className="font-semibold text-bd-ink">{result.booking_ref}</strong>. Quote it whenever you contact {tenantName}.
      </p>
    </div>
  )
}

/* Copies the booking reference; says so for a moment, and to screen readers. */
function CopyRef({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])
  return (
    <button
      type="button"
      onClick={() => { navigator.clipboard?.writeText(value).then(() => setCopied(true)).catch(() => {}) }}
      className="prop-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-prop-text transition-colors hover:bg-prop-soft"
    >
      {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      <span className="sr-only"> booking reference</span>
    </button>
  )
}

function Row({ label, value, money = false }: { label: string; value: string; money?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="shrink-0 text-bd-slate">{label}</dt>
      <dd className={`min-w-0 text-right text-bd-ink ${money ? 'bd-num' : ''}`}>{value}</dd>
    </div>
  )
}

/* Calm notices: a word, an icon and a tint, never colour alone (DESIGN.md §6). */
const NOTICE = 'mb-6 flex items-start gap-2.5 rounded-2xl px-4 py-3.5 text-[15px] leading-relaxed'

/* ── Main component ────────────────────────────────────────────────────── */

export function BookingFlow({
  categories,
  tenant,
  initialCategoryId,
  embedded = false,
  headingClassName = 'font-display text-[26px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[32px]',
}: BookingFlowProps & { headingClassName?: string }) {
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
          : fieldMsg ?? 'Booking failed. Please try again or contact the property.'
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

  const title = paidAndDone ? 'Your booking' : step === 1 ? 'Choose a room' : step === 2 ? 'Your details' : null
  const lead = paidAndDone
    ? null
    : step === 1
      ? <>Prices are in Ghana cedis and show how each room is billed. You book and pay {tenant.name} directly.</>
      : step === 2 && selectedCategory
        ? <>Only your dates, name and phone number are needed to book.</>
        : null

  return (
    <div>
      {/* Step heading and progress */}
      <div className={`flex flex-col-reverse gap-5 sm:flex-row sm:items-end sm:justify-between ${title ? 'mb-7 sm:mb-9' : 'mb-8'}`}>
        {title ? (
          <div className="min-w-0">
            <h2 id="rooms-heading" className={headingClassName}>{title}</h2>
            {lead && <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-bd-slate [text-wrap:pretty]">{lead}</p>}
          </div>
        ) : <span />}
        {!paidAndDone && <GuestStepper steps={['Room', 'Your details', 'Confirmation']} current={step} label="Booking progress" />}
      </div>

      {payStatus === 'success' && (
        <div role="status" className={`${NOTICE} bg-[#E7F4EC] text-bd-ink`}>
          <Check className="mt-1 h-4 w-4 shrink-0 text-bd-success" strokeWidth={2.6} aria-hidden="true" />
          <p><span className="font-semibold">Payment received.</span> Your booking is confirmed — see your inbox/SMS for the receipt.</p>
        </div>
      )}
      {payStatus === 'resolution' && (
        <div role="status" className={`${NOTICE} bg-bd-peach-100 text-bd-ink`}>
          <Info className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>Payment was received after the booking hold expired. The property has been notified and will contact you to restore the booking or arrange a refund.</p>
        </div>
      )}
      {payStatus === 'pending' && (
        <div role="status" className={`${NOTICE} bg-bd-peach-100 text-bd-ink`}>
          <Clock className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
          <p><span className="font-semibold">Waiting for payment approval.</span> If you paid by Mobile Money, approve the prompt on your phone. We confirm your booking by SMS as soon as it goes through, so there is no need to pay again.</p>
        </div>
      )}
      {payStatus === 'failed' && (
        <div role="status" className={`${NOTICE} bg-bd-peach-100 text-bd-ink`}>
          <Info className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>Payment was not completed. Start a new booking or contact the property to pay manually.</p>
        </div>
      )}
      {payStatus === 'error' && (
        <div role="alert" className={`${NOTICE} bg-bd-danger/[0.07] text-bd-danger`}>
          <AlertCircle className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>Something went wrong while verifying your payment. Please contact the property with your booking reference.</p>
        </div>
      )}

      {/* Errors on the details step are shown beside its button */}
      {error && step !== 2 && (
        <div role="alert" className={`${NOTICE} bg-bd-danger/[0.07] text-bd-danger`}>
          <AlertCircle className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{error}</p>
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
          businessType={tenant.businessType ?? 'hostel'}
          embedded={embedded}
          error={error}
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
          headingId="rooms-heading"
        />
      )}
    </div>
  )
}
