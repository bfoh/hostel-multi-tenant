import { describe, it, expect } from 'vitest'
import { inclusiveTaxBreakdown } from '@/lib/tax/ghana'

describe('tax inside a tax-inclusive price (2026 rules)', () => {
  it('GRA example: GH₵1,200 with VAT is GH₵1,000 + NHIL 25 + GETFund 25 + VAT 150', () => {
    expect(inclusiveTaxBreakdown(120_000, { vatRegistered: true, tourismLevy: false })).toEqual({
      net: 100_000, nhil: 2_500, getfund: 2_500, vat: 15_000, tourismLevy: 0, totalTax: 20_000, total: 120_000,
    })
  })

  it('adds the 1% Tourism Levy on the same pre-tax value', () => {
    expect(inclusiveTaxBreakdown(121_000, { vatRegistered: true, tourismLevy: true })).toEqual({
      net: 100_000, nhil: 2_500, getfund: 2_500, vat: 15_000, tourismLevy: 1_000, totalTax: 21_000, total: 121_000,
    })
  })

  it('always adds up to exactly what the guest paid', () => {
    for (const total of [1, 999, 1_000, 6_000, 20_000, 33_333, 123_457, 9_999_999]) {
      for (const s of [
        { vatRegistered: true, tourismLevy: true },
        { vatRegistered: true, tourismLevy: false },
        { vatRegistered: false, tourismLevy: true },
      ]) {
        const b = inclusiveTaxBreakdown(total, s)
        expect(b.net + b.nhil + b.getfund + b.vat + b.tourismLevy).toBe(total)
        expect(b.net).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('shows no tax for a property that is not registered', () => {
    expect(inclusiveTaxBreakdown(20_000, { vatRegistered: false, tourismLevy: false }))
      .toMatchObject({ net: 20_000, totalTax: 0 })
  })

  it('Tourism Levy only (not VAT-registered): 1% of the pre-tax value', () => {
    expect(inclusiveTaxBreakdown(10_100, { vatRegistered: false, tourismLevy: true }))
      .toMatchObject({ net: 10_000, tourismLevy: 100, vat: 0, nhil: 0, getfund: 0 })
  })
})
