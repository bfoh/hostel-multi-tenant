/**
 * Ghana Revenue Authority (GRA) tax computation utilities
 *
 * VAT:      15% of taxable supply
 * NHIL:     2.5% of taxable supply   (National Health Insurance Levy)
 * GETFund:  2.5% of taxable supply   (Ghana Education Trust Fund)
 *
 * Total levy rate: 20%
 * Split ratio: VAT 15 / NHIL 2.5 / GETFund 2.5 = 6 : 1 : 1
 *
 * All amounts in pesewas (integer, GHS × 100).
 */

export interface GhanaTaxBreakdown {
  subtotal:      number  // taxable supply before levies
  vat:           number  // 15%
  nhil:          number  // 2.5%
  getfund:       number  // 2.5%
  totalTax:      number  // 20%
  total:         number  // subtotal + totalTax
}

/**
 * Compute Ghana VAT/NHIL/GETFund from a subtotal (pesewas).
 * Rounds each levy to the nearest pesewa; rounding errors accumulate in VAT.
 */
export function computeGhanaTax(subtotalPesewas: number): GhanaTaxBreakdown {
  const nhil    = Math.round(subtotalPesewas * 0.025)
  const getfund = Math.round(subtotalPesewas * 0.025)
  const vat     = Math.round(subtotalPesewas * 0.15)
  const totalTax = vat + nhil + getfund
  return {
    subtotal: subtotalPesewas,
    vat,
    nhil,
    getfund,
    totalTax,
    total: subtotalPesewas + totalTax,
  }
}

/**
 * Split a combined tax_amount back into VAT / NHIL / GETFund.
 * Used when we only have the total levy stored (legacy rows).
 * Split: VAT = 75%, NHIL = 12.5%, GETFund = 12.5%
 */
export function splitGhanaTax(combinedTaxPesewas: number): {
  vat: number; nhil: number; getfund: number
} {
  const nhil    = Math.round(combinedTaxPesewas * 0.125)
  const getfund = Math.round(combinedTaxPesewas * 0.125)
  const vat     = combinedTaxPesewas - nhil - getfund   // remainder to VAT
  return { vat, nhil, getfund }
}

/** Format a pesewa value as GHS string, e.g. "GH₵ 1,250.00" */
export function formatGHSTax(pesewas: number): string {
  return new Intl.NumberFormat('en-GH', {
    style: 'currency',
    currency: 'GHS',
    minimumFractionDigits: 2,
  }).format(pesewas / 100)
}

/**
 * Which tax note an invoice footer may print. Saying VAT or levies are
 * charged or included is only true when the invoice carries tax.
 */
export function invoiceTaxNote(taxAmountPesewas: number | null | undefined, isVatRegistered: boolean): 'vat' | 'levies' | 'none' {
  if (!(Number(taxAmountPesewas ?? 0) > 0)) return 'none'
  return isVatRegistered ? 'vat' : 'levies'
}

/* ── Tax inside a tax-inclusive price (from 1 January 2026) ─────────────────
 *
 * VAT Act 2025 (Act 1151), in force 1 Jan 2026: VAT 15%, NHIL 2.5% and
 * GETFund 2.5% are all charged on the same base, the value before taxes
 * (no more levies-then-VAT cascade; the 1% COVID-19 levy is abolished).
 * GRA requires a separate line for each, and their total.
 *
 * Tourism Levy (Tourism Act 2011, Act 817; L.I. 2185): 1% of the charge for
 * accommodation and other covered services, borne by the guest, collected by
 * GTA-registered operators. Existing taxes are left out of its base, so it is
 * 1% of the same pre-tax value, shown on its own line.
 *
 * Beddilo prices are what the guest pays, taxes included (usual for Ghana
 * hospitality). The invoice works the taxes back out of that total, so the
 * amount paid never changes. Only a VAT-registered business may show VAT,
 * NHIL and GETFund; only a business that charges the Tourism Levy shows it.
 */

export interface InvoiceTaxSettings {
  /** Registered for VAT with GRA: show VAT, NHIL and GETFund. */
  vatRegistered: boolean
  /** Registered with the Ghana Tourism Authority: show the 1% Tourism Levy. */
  tourismLevy: boolean
}

export interface InclusiveTaxBreakdown {
  /** The value before any tax or levy (GRA's "value of the supply"). */
  net: number
  nhil: number
  getfund: number
  vat: number
  tourismLevy: number
  /** NHIL + GETFund + VAT + Tourism Levy. */
  totalTax: number
  /** What the guest pays: net + totalTax. Equal to the input. */
  total: number
}

export const VAT_RATE = 0.15
export const NHIL_RATE = 0.025
export const GETFUND_RATE = 0.025
export const TOURISM_LEVY_RATE = 0.01

/** Whether an invoice for this property carries any tax lines. */
export function chargesTax(s: InvoiceTaxSettings): boolean {
  return s.vatRegistered || s.tourismLevy
}

/**
 * Splits a tax-inclusive total (pesewas) into its pre-tax value and each tax.
 * Every tax is worked out on the pre-tax value and rounded to the pesewa;
 * the pre-tax value takes up any rounding so the lines always add up to
 * exactly the total.
 */
export function inclusiveTaxBreakdown(totalPesewas: number, s: InvoiceTaxSettings): InclusiveTaxBreakdown {
  const total = Math.max(0, Math.round(totalPesewas))
  const rate = (s.vatRegistered ? VAT_RATE + NHIL_RATE + GETFUND_RATE : 0) + (s.tourismLevy ? TOURISM_LEVY_RATE : 0)
  if (rate === 0 || total === 0) {
    return { net: total, nhil: 0, getfund: 0, vat: 0, tourismLevy: 0, totalTax: 0, total }
  }
  const base = total / (1 + rate)
  const nhil = s.vatRegistered ? Math.round(base * NHIL_RATE) : 0
  const getfund = s.vatRegistered ? Math.round(base * GETFUND_RATE) : 0
  const vat = s.vatRegistered ? Math.round(base * VAT_RATE) : 0
  const tourismLevy = s.tourismLevy ? Math.round(base * TOURISM_LEVY_RATE) : 0
  const totalTax = nhil + getfund + vat + tourismLevy
  return { net: total - totalTax, nhil, getfund, vat, tourismLevy, totalTax, total }
}
