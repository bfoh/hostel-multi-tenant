import { describe, expect, it } from 'vitest'

import { canSeeRevenue } from '@/lib/auth/revenue-access'

describe('who sees revenue', () => {
  it.each(['owner', 'manager', 'admin'])('%s does', (role) => {
    expect(canSeeRevenue(role)).toBe(true)
  })

  it.each(['receptionist', 'housekeeper', 'accountant', 'security', 'maintenance', '', null, undefined])('%s does not', (role) => {
    expect(canSeeRevenue(role)).toBe(false)
  })
})
