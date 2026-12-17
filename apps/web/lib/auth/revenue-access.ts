/**
 * Who may see the property's takings (revenue totals and trends): owners and
 * managers only. Other staff still see what their work needs, such as a
 * booking's amount or the cash to count at the end of a shift.
 */
const REVENUE_ROLES = new Set(['owner', 'manager', 'admin'])

export function canSeeRevenue(role: string | null | undefined): boolean {
  return !!role && REVENUE_ROLES.has(role)
}
