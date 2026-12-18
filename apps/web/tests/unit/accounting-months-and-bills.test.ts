import { describe, expect, it } from 'vitest'

import { monthKeyUtc } from '@/lib/data/accounting'
import { isOwedBill } from '@/lib/data/ap'

describe('monthKeyUtc', () => {
  it('keeps the current month just after midnight UTC on the 1st', () => {
    const now = new Date('2026-12-01T00:30:00Z')
    expect(monthKeyUtc(now, 0)).toBe('2026-12')
    expect(monthKeyUtc(now, -5)).toBe('2026-07')
  })
  it('crosses the year', () => {
    expect(monthKeyUtc(new Date('2027-02-15T12:00:00Z'), -5)).toBe('2026-09')
  })
  it('gives six distinct months ending this month', () => {
    const now = new Date('2026-12-18T23:59:00Z')
    const keys = [5, 4, 3, 2, 1, 0].map((i) => monthKeyUtc(now, -i))
    expect(keys).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'])
  })
})

describe('isOwedBill', () => {
  it('counts approved and part-paid bills, not drafts, paid or cancelled', () => {
    expect(isOwedBill('approved')).toBe(true)
    expect(isOwedBill('partial')).toBe(true)
    expect(isOwedBill('draft')).toBe(false)
    expect(isOwedBill('paid')).toBe(false)
    expect(isOwedBill('cancelled')).toBe(false)
  })
})
