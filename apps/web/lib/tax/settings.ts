import type { InvoiceTaxSettings } from '@/lib/tax/ghana'

/** A property's tax details as printed on invoices. */
export interface TenantTaxDetails extends InvoiceTaxSettings {
  tin: string | null
  vatNumber: string | null
  gtaLicence: string | null
}

/**
 * Reads the tax settings from a tenants row. Takes the whole row (select '*')
 * so it keeps working whether or not the newest columns exist yet.
 */
export function taxDetailsFromTenant(row: Record<string, unknown> | null | undefined): TenantTaxDetails {
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
  return {
    vatRegistered: row?.is_vat_registered === true,
    tourismLevy: row?.charges_tourism_levy === true,
    tin: text(row?.tin),
    vatNumber: text(row?.vat_reg_number),
    gtaLicence: text(row?.gta_license_number),
  }
}
