import { billableUnits, stayTotal } from '@/lib/bookings/stay-pricing'

/**
 * Seasonal prices and discounts (Settings → Rates, table rate_overrides)
 * applied to what guests see and pay.
 *
 * An override changes a room type's price for a date range (both ends
 * included):
 *   fixed        the price per unit becomes `value` GHS
 *   percent_add  the base price plus `value` %
 *   percent_off  the base price minus `value` % (a discount)
 * An override without a category covers every room type.
 *
 * When two overrides cover the same day, the one for the specific room type
 * wins over a property-wide one; between equals, the most recently created
 * wins. They never stack, so the price is always easy to explain.
 *
 * Nightly rooms are priced night by night, so a stay that starts before a
 * Christmas price and runs into it pays each night's own price. Weekly,
 * monthly and semester rooms are priced on the check-in date.
 *
 * Pure: shared by the server (what the booking charges) and the booking page
 * (what the guest sees before booking), so both always agree.
 */

export type RateOverrideType = 'fixed' | 'percent_add' | 'percent_off'

export interface RateOverride {
  id: string
  /** Shown to guests next to a discount ("Christmas offer"). */
  name: string
  category_id: string | null
  rate_type: RateOverrideType
  /** GHS for fixed; a percentage otherwise. */
  value: number
  /** YYYY-MM-DD, inclusive. */
  starts_on: string
  /** YYYY-MM-DD, inclusive. */
  ends_on: string
  created_at: string
}

/** The columns guests may see: never notes, which are internal. */
export const PUBLIC_RATE_OVERRIDE_COLUMNS = 'id, name, category_id, rate_type, value, starts_on, ends_on, created_at'

const DAY_MS = 86_400_000

/** Today as YYYY-MM-DD. Ghana keeps UTC all year. */
export function todayISO(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

/** Normalise a row from the database (numeric comes back as a string from some clients). */
export function toRateOverride(row: Record<string, unknown>): RateOverride | null {
  const value = Number(row.value)
  const type = row.rate_type
  if (!Number.isFinite(value) || value < 0) return null
  if (type !== 'fixed' && type !== 'percent_add' && type !== 'percent_off') return null
  if (typeof row.starts_on !== 'string' || typeof row.ends_on !== 'string') return null
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    category_id: (row.category_id as string | null) ?? null,
    rate_type: type,
    value,
    starts_on: row.starts_on.slice(0, 10),
    ends_on: row.ends_on.slice(0, 10),
    created_at: String(row.created_at ?? ''),
  }
}

/** The override that sets this room type's price on this date, if any. */
export function overrideOn(
  date: string,
  categoryId: string,
  overrides: readonly RateOverride[],
): RateOverride | null {
  let best: RateOverride | null = null
  for (const o of overrides) {
    if (o.category_id !== null && o.category_id !== categoryId) continue
    if (date < o.starts_on || date > o.ends_on) continue
    if (!best) { best = o; continue }
    const oSpecific = o.category_id !== null
    const bestSpecific = best.category_id !== null
    if (oSpecific !== bestSpecific) {
      if (oSpecific) best = o
      continue
    }
    if (o.created_at > best.created_at) best = o
  }
  return best
}

/** Price per unit in pesewas once an override applies. Never below zero. */
export function priceWith(baseRate: number, override: RateOverride | null): number {
  if (!override) return baseRate
  switch (override.rate_type) {
    case 'fixed':       return Math.max(0, Math.round(override.value * 100))
    case 'percent_add': return Math.max(0, Math.round(baseRate * (1 + override.value / 100)))
    case 'percent_off': return Math.max(0, Math.round(baseRate * (1 - Math.min(override.value, 100) / 100)))
  }
}

export interface RoomOffer {
  /** What one unit costs on that date, in pesewas. */
  price: number
  /** The usual price, only when `price` is lower (shown crossed out). */
  was: number | null
  /** The discount guests see, only when `price` is lower. */
  deal: { name: string; percent: number; ends_on: string } | null
}

/** A room type's price on one date, as guests see it. */
export function offerOn(
  baseRate: number,
  categoryId: string,
  date: string,
  overrides: readonly RateOverride[],
): RoomOffer {
  const o = overrideOn(date, categoryId, overrides)
  const price = priceWith(baseRate, o)
  if (!o || price >= baseRate || baseRate <= 0) return { price, was: null, deal: null }
  return {
    price,
    was: baseRate,
    deal: { name: o.name, percent: Math.round(((baseRate - price) / baseRate) * 100), ends_on: o.ends_on },
  }
}

export interface StayQuote {
  units: number
  /** The stay at the usual price. */
  baseTotal: number
  /** What the guest pays. */
  total: number
  /** baseTotal − total when the stay is cheaper, else 0. */
  discount: number
  /** The overrides that changed the price, in date order, each once. */
  applied: RateOverride[]
}

/** The price of a stay, in pesewas. */
export function quoteStay(args: {
  baseRate: number
  rateUnit: string | null | undefined
  categoryId: string
  checkIn: string
  checkOut: string | null | undefined
  overrides: readonly RateOverride[]
  /** The usual price on a date when it isn't base_rate: the calendar a
   *  property's own system sends through Beddilo Connect. */
  basePriceOn?: (date: string) => number | null
}): StayQuote {
  const { baseRate, rateUnit, categoryId, checkIn, checkOut, overrides, basePriceOn } = args
  const baseOn = (date: string) => basePriceOn?.(date) ?? baseRate
  const units = billableUnits(rateUnit, checkIn, checkOut)
  let baseTotal = basePriceOn ? 0 : stayTotal(baseRate, rateUnit, checkIn, checkOut)
  const applied: RateOverride[] = []
  const note = (o: RateOverride | null) => {
    if (o && !applied.some((a) => a.id === o.id)) applied.push(o)
  }

  let total: number
  // Overrides that changed a night's price (0% off isn't worth naming).
  const changedIds = new Set<string>()
  if (rateUnit === 'night' && checkOut && checkOut > checkIn) {
    total = 0
    for (let i = 0; i < units; i++) {
      const date = addDays(checkIn, i)
      const base = baseOn(date)
      const o = overrideOn(date, categoryId, overrides)
      note(o)
      const price = priceWith(base, o)
      if (o && price !== base) changedIds.add(o.id)
      total += price
      if (basePriceOn) baseTotal += base
    }
  } else {
    const base = baseOn(checkIn.slice(0, 10))
    const o = overrideOn(checkIn.slice(0, 10), categoryId, overrides)
    note(o)
    const price = priceWith(base, o)
    if (o && price !== base) changedIds.add(o.id)
    total = price * units
    if (basePriceOn) baseTotal = base * units
  }

  const changed = applied.filter((o) => changedIds.has(o.id))
  return { units, baseTotal, total, discount: Math.max(0, baseTotal - total), applied: changed }
}

/**
 * The booking row's money columns for a quote. A cheaper stay keeps the
 * usual price as total_amount and records the saving as discount_amount
 * with the offer's name as the reason, so the owner's reports show the
 * discount given; final_amount (total − discount) is what the guest pays.
 * A dearer stay (a peak price) is simply a higher total.
 */
export function bookingAmounts(q: StayQuote): {
  rate_per_unit: number
  total_amount: number
  discount_amount: number
  discount_reason: string | null
} {
  if (q.discount > 0) {
    return {
      rate_per_unit: Math.round(q.baseTotal / Math.max(1, q.units)),
      total_amount: q.baseTotal,
      discount_amount: q.discount,
      discount_reason: q.applied.map((o) => o.name).join('; ').slice(0, 200) || 'Special offer',
    }
  }
  return {
    rate_per_unit: Math.round(q.total / Math.max(1, q.units)),
    total_amount: q.total,
    discount_amount: 0,
    discount_reason: null,
  }
}
