import { describe, expect, it } from 'vitest'
import { formatDate, formatDateRange, formatDateTime, formatMoney, formatRelative, formatTime, toISODate } from '@/lib/format'

describe('formatMoney', () => {
  it('formats pesewas with no space and a true minus', () => {
    expect(formatMoney(123400)).toBe('GH₵1,234.00')
    expect(formatMoney(-2000)).toBe('\u2212GH₵20.00')
    expect(formatMoney(2000, { sign: 'always' })).toBe('+GH₵20.00')
    expect(formatMoney(-2000, { negative: 'parens' })).toBe('(GH₵20.00)')
    expect(formatMoney(450000, { trimZeros: true })).toBe('GH₵4,500')
    expect(formatMoney(123456789, { compact: true })).toBe('GH₵1.2M')
    expect(formatMoney(0)).toBe('GH₵0.00')
    expect(formatMoney(null)).toBe('GH₵0.00')
  })
})

describe('dates', () => {
  it('uses 17 Dec 2026 style', () => {
    expect(formatDate('2026-12-17')).toBe('17 Dec 2026')
    expect(formatDate('2026-12-17', 'weekday')).toBe('Thu 17 Dec')
    expect(formatDate('2026-09-03')).toBe('3 Sep 2026')
    expect(formatDateTime('2026-12-17T14:05:00Z')).toBe('17 Dec 2026, 14:05')
    expect(formatDateRange('2026-12-01', '2026-12-31')).toBe('1–31 Dec 2026')
    expect(formatDateRange('2026-11-28', '2026-12-03')).toBe('28 Nov – 3 Dec 2026')
    expect(formatDate(null)).toBe('—')
    expect(toISODate('2026-12-17')).toBe('2026-12-17')
  })
  it('relative', () => {
    const now = new Date('2026-12-17T14:00:00Z')
    expect(formatRelative('2026-12-17T12:00:00Z', now)).toBe('2h ago')
    expect(formatRelative('2026-12-17T13:59:30Z', now)).toBe('just now')
  })
})

describe('dates in any time zone (Africa/Accra everywhere)', () => {
  const zones = ['Europe/Berlin', 'America/Los_Angeles', 'Asia/Tokyo', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'UTC']
  const original = process.env.TZ
  const inZone = (tz: string, fn: () => void) => {
    process.env.TZ = tz
    try { fn() } finally { process.env.TZ = original }
  }

  for (const tz of zones) {
    it(`keeps calendar dates and stays on Accra time under ${tz}`, () => {
      inZone(tz, () => {
        // sanity: the zone really changed (except UTC)
        if (tz !== 'UTC') expect(new Date('2026-12-16T00:00:00Z').getTimezoneOffset()).not.toBe(0)
        // date-only strings never shift
        expect(formatDate('2026-12-16')).toBe('16 Dec 2026')
        expect(formatDateRange('2026-12-16', '2027-05-07')).toBe('16 Dec 2026 – 7 May 2027')
        expect(toISODate('2026-12-16')).toBe('2026-12-16')
        // a calendar date parsed in local time (new Date(y, m, d) / parseISO) stays that day
        expect(formatDate(new Date(2026, 11, 16))).toBe('16 Dec 2026')
        // instants show Accra wall time, not the device's
        expect(formatDateTime('2026-12-16T23:30:00Z')).toBe('16 Dec 2026, 23:30')
        expect(formatDateTime('2026-12-16T23:30:00+02:00')).toBe('16 Dec 2026, 21:30')
        expect(formatTime('2026-12-17T00:15:00.000Z')).toBe('00:15')
        // zone-less timestamps are Accra wall time
        expect(formatDateTime('2026-12-16T09:30')).toBe('16 Dec 2026, 09:30')
        expect(formatDateTime('2026-12-16 09:30:00')).toBe('16 Dec 2026, 09:30')
        expect(toISODate('2026-12-16T23:59:00Z')).toBe('2026-12-16')
      })
    })
  }

  it('never shows a past event as "in X h"', () => {
    const now = new Date('2026-12-18T10:00:00Z')
    // 2 h "ahead" of this clock (skew): clamped
    expect(formatRelative('2026-12-18T12:00:00Z', now)).toBe('just now')
    expect(formatRelative('2026-12-18T08:00:00Z', now)).toBe('2h ago')
    // opt-in for real upcoming events
    expect(formatRelative('2026-12-18T12:00:00Z', now, { allowFuture: true })).toBe('in 2h')
  })
})
