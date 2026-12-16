import { z } from 'zod'
import { addDays, daysBetween } from '@/lib/connect/calendar'
import { todayISO } from '@/lib/pricing/rate-overrides'

/**
 * Request bodies the Connect API accepts. Money is always in pesewas
 * (GHS × 100), as in Beddilo's webhooks; dates are YYYY-MM-DD and ranges
 * include both ends.
 */

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), 'Not a real date')

/** How far ahead a calendar may go, and the most nights one request may touch. */
export const CALENDAR_MAX_DAYS_AHEAD = 730
export const CALENDAR_MAX_NIGHTS_PER_REQUEST = 5000

export const availabilityUpdate = z
  .object({
    room_type: z.string().trim().min(1).max(64),
    from: isoDate,
    to: isoDate,
    units_available: z.number().int().min(0).max(10_000).nullable().optional(),
    price: z.number().int().min(0).max(100_000_000).nullable().optional(),
    closed: z.boolean().optional(),
    min_stay: z.number().int().min(1).max(365).nullable().optional(),
  })
  .strict()
  .refine((u) => u.to >= u.from, { message: '"to" must be on or after "from"', path: ['to'] })
  .refine(
    (u) => u.units_available !== undefined || u.price !== undefined || u.closed !== undefined || u.min_stay !== undefined,
    { message: 'Send at least one of units_available, price, closed, min_stay' },
  )

export const availabilityBody = z
  .object({ updates: z.array(availabilityUpdate).min(1).max(100) })
  .strict()
  .superRefine((body, ctx) => {
    const earliest = addDays(todayISO(), -1)
    const latest = addDays(todayISO(), CALENDAR_MAX_DAYS_AHEAD)
    let nights = 0
    body.updates.forEach((u, i) => {
      if (u.from < earliest) ctx.addIssue({ code: 'custom', path: ['updates', i, 'from'], message: 'Dates before yesterday can’t be changed' })
      if (u.to > latest) ctx.addIssue({ code: 'custom', path: ['updates', i, 'to'], message: `Dates more than ${CALENDAR_MAX_DAYS_AHEAD} days ahead can’t be set` })
      nights += daysBetween(u.from, u.to) + 1
    })
    if (nights > CALENDAR_MAX_NIGHTS_PER_REQUEST) {
      ctx.addIssue({ code: 'custom', path: ['updates'], message: `At most ${CALENDAR_MAX_NIGHTS_PER_REQUEST} room-nights per request; split the update` })
    }
  })

export const offerBody = z
  .object({
    name: z.string().trim().min(1).max(80),
    /** A room type id or code; omit for every room type. */
    room_type: z.string().trim().min(1).max(64).nullable().optional(),
    type: z.enum(['percent_off', 'percent_add', 'fixed_price']),
    /** Percent for percent_off / percent_add; pesewas for fixed_price. */
    value: z.number().min(0).max(100_000_000),
    starts_on: isoDate,
    ends_on: isoDate,
    active: z.boolean().optional().default(true),
  })
  .strict()
  .refine((o) => o.ends_on >= o.starts_on, { message: '"ends_on" must be on or after "starts_on"', path: ['ends_on'] })
  .refine((o) => !(o.type === 'percent_off' && o.value > 100), { message: 'A discount can’t be more than 100%', path: ['value'] })
  .refine((o) => o.type === 'fixed_price' ? Number.isInteger(o.value) : true, { message: 'fixed_price is in pesewas (a whole number)', path: ['value'] })

export const externalId = z.string().regex(/^[A-Za-z0-9._:-]{1,64}$/, 'Use 1–64 letters, digits, . _ : or -')

export const acknowledgeBody = z
  .object({ external_ref: z.string().trim().min(1).max(100) })
  .strict()

export const cancelBody = z
  .object({ reason: z.string().trim().min(1).max(300) })
  .strict()

/** ?from=&to= for reading the calendar (to inclusive), at most 400 nights. */
export const calendarQuery = z
  .object({ from: isoDate, to: isoDate, room_type: z.string().trim().min(1).max(64).optional() })
  .refine((q) => q.to >= q.from, { message: '"to" must be on or after "from"', path: ['to'] })
  .refine((q) => daysBetween(q.from, q.to) < 400, { message: 'Read at most 400 nights at a time', path: ['to'] })
