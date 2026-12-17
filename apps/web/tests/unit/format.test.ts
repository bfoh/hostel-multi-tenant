import { describe, expect, it } from 'vitest'
import { formatDate, formatDateRange, formatDateTime, formatMoney, formatRelative, toISODate } from '@/lib/format'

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
    expect(formatRelative('2026-12-17T12:00:00Z', now)).toBe('2 h ago')
    expect(formatRelative('2026-12-17T13:59:30Z', now)).toBe('just now')
  })
})
