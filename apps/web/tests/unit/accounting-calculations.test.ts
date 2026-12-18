import { describe, expect, it } from 'vitest'

import {
  averageMonthlyBurn,
  liquidityRatios,
  monthLabel,
  netTrialBalanceColumns,
} from '@/lib/data/accounting'
import { heldAssetValue, isHeldAsset } from '@/lib/data/assets'
import { openBillTabCount } from '@/lib/data/ap'
import { priorWindow, resolvePeriod } from '@/lib/data/custom-reports'
import { calendarDaysBetween, taxFilingDueDate } from '@/lib/data/period-math'
import { invoiceTaxNote } from '@/lib/tax/ghana'

describe('averageMonthlyBurn', () => {
  it('leaves out the current part-month', () => {
    // Jul..Dec; Dec (last) is only a few days in
    const trend = [100, 100, 100, 300, 300, 300, 10].map((expenses) => ({ expenses }))
    expect(averageMonthlyBurn(trend)).toBe(300)
  })
  it('skips completed months with no spending', () => {
    const trend = [0, 0, 0, 0, 200, 0, 50].map((expenses) => ({ expenses }))
    expect(averageMonthlyBurn(trend)).toBe(200)
  })
  it('is zero with no completed spending', () => {
    expect(averageMonthlyBurn([{ expenses: 0 }, { expenses: 500 }])).toBe(0)
  })
})

describe('monthLabel', () => {
  it('uses Sep, not Sept', () => {
    expect(monthLabel('2026-09')).toBe('Sep 26')
    expect(monthLabel('2027-01')).toBe('Jan 27')
  })
})

describe('liquidityRatios', () => {
  const tb = [
    { code: '1010', type: 'asset' as const, balance: 1000 },
    { code: '1020', type: 'asset' as const, balance: 2000 },
    { code: '1100', type: 'asset' as const, balance: 500 },
    { code: '1300', type: 'asset' as const, balance: 400 },
    { code: '1400', type: 'asset' as const, balance: 100 },
    { code: '1500', type: 'asset' as const, balance: 9000 },
    { code: '2010', type: 'liability' as const, balance: 1000 },
    { code: '2300', type: 'liability' as const, balance: 1000 },
  ]
  it('counts inventory and input VAT as current, fixed assets not', () => {
    const r = liquidityRatios(tb)
    expect(r.currentAssets).toBe(4000)
    expect(r.currentLiabilities).toBe(2000)
    expect(r.currentRatio).toBe(2)
  })
  it('takes inventory out once for the quick ratio', () => {
    expect(liquidityRatios(tb).quickRatio).toBe(1.8)
  })
  it('is null with no current liabilities', () => {
    expect(liquidityRatios(tb.filter((a) => a.type === 'asset')).currentRatio).toBeNull()
  })
})

describe('netTrialBalanceColumns', () => {
  it('puts the net balance in one column', () => {
    expect(netTrialBalanceColumns({ total_debit: 900, total_credit: 300 })).toEqual({ debit: 600, credit: 0 })
    expect(netTrialBalanceColumns({ total_debit: 100, total_credit: 400 })).toEqual({ debit: 0, credit: 300 })
    expect(netTrialBalanceColumns({ total_debit: 50, total_credit: 50 })).toEqual({ debit: 0, credit: 0 })
  })
})

describe('resolvePeriod', () => {
  it('starts year to date on 1 January', () => {
    expect(resolvePeriod({ kind: 'ytd' }, '2026-12-18')).toMatchObject({ from: '2026-01-01', to: '2026-12-18' })
  })
  it('handles month, quarter, last month and last year', () => {
    expect(resolvePeriod({ kind: 'mtd' }, '2026-12-18').from).toBe('2026-12-01')
    expect(resolvePeriod({ kind: 'qtd' }, '2026-11-05').from).toBe('2026-10-01')
    expect(resolvePeriod({ kind: 'last_month' }, '2026-03-10')).toMatchObject({ from: '2026-02-01', to: '2026-02-28' })
    expect(resolvePeriod({ kind: 'last_month' }, '2027-01-02')).toMatchObject({ from: '2026-12-01', to: '2026-12-31' })
    expect(resolvePeriod({ kind: 'last_year' }, '2026-12-18')).toMatchObject({ from: '2025-01-01', to: '2025-12-31' })
  })
  it('shifts comparison windows by whole days', () => {
    expect(priorWindow({ from: '2026-01-01', to: '2026-01-31' }, 'prior_year')).toMatchObject({ from: '2025-01-01', to: '2025-01-31' })
    expect(priorWindow({ from: '2026-02-01', to: '2026-02-10' }, 'prior_period')).toMatchObject({ from: '2026-01-22', to: '2026-01-31' })
  })
})

describe('asset totals', () => {
  it('leaves disposed and lost assets out of the value', () => {
    expect(isHeldAsset('active')).toBe(true)
    expect(isHeldAsset('maintenance')).toBe(true)
    expect(isHeldAsset('disposed')).toBe(false)
    expect(isHeldAsset('lost')).toBe(false)
    expect(heldAssetValue([
      { status: 'active', purchase_price: 100 },
      { status: 'maintenance', purchase_price: 50 },
      { status: 'disposed', purchase_price: 1000 },
      { status: 'lost', purchase_price: 1000 },
      { status: 'active', purchase_price: null },
    ])).toBe(150)
  })
})

describe('openBillTabCount', () => {
  it('counts drafts, approved and part-paid bills like the Open list', () => {
    expect(openBillTabCount({
      draft: { count: 1 }, approved: { count: 2 }, partial: { count: 1 }, paid: { count: 5 }, cancelled: { count: 2 },
    })).toBe(4)
  })
})

describe('tax deadlines', () => {
  it('puts PAYE on the 15th, SSNIT on the 14th and VAT at month end of the next month', () => {
    expect(taxFilingDueDate('PAYE', 2026, 11)).toBe('2026-12-15')
    expect(taxFilingDueDate('SSNIT', 2026, 11)).toBe('2026-12-14')
    expect(taxFilingDueDate('VAT + NHIL + GETFund', 2026, 11)).toBe('2026-12-31')
    expect(taxFilingDueDate('VAT + NHIL + GETFund', 2026, 12)).toBe('2027-01-31')
    expect(taxFilingDueDate('PAYE', 2026, 12)).toBe('2027-01-15')
  })
  it('counts whole calendar days', () => {
    expect(calendarDaysBetween('2026-12-18', '2026-12-31')).toBe(13)
    expect(calendarDaysBetween('2026-12-18', '2026-12-18')).toBe(0)
    expect(calendarDaysBetween('2026-12-18', '2026-12-15')).toBe(-3)
    expect(calendarDaysBetween('2026-12-18', '2027-01-15')).toBe(28)
  })
})

describe('invoiceTaxNote', () => {
  it('only mentions VAT or levies when the invoice carries tax', () => {
    expect(invoiceTaxNote(0, true)).toBe('none')
    expect(invoiceTaxNote(null, false)).toBe('none')
    expect(invoiceTaxNote(500, true)).toBe('vat')
    expect(invoiceTaxNote(500, false)).toBe('levies')
  })
})
