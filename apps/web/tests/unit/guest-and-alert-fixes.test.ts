import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }))
vi.mock('@/lib/auth/tenant', () => ({ getServerTenantId: async () => null }))

import { pickCurrentStay } from '@/lib/occupant/current-stay'
import { paidExtrasAsPayments } from '@/lib/occupant/paid-extras'
import { monthlyRecurringIncome } from '@/lib/billing-mrr'
import { pendingBankDraftTotal } from '@/lib/data/intelligence'

describe('pickCurrentStay', () => {
  const today = '2026-12-18'
  it('picks the room the guest is checked in to over a newer, later booking', () => {
    const stays = [
      { id: 'next-term', status: 'confirmed', check_in_date: '2027-05-10' },
      { id: 'now', status: 'checked_in', check_in_date: '2026-09-01' },
    ]
    expect(pickCurrentStay(stays, today)?.id).toBe('now')
  })
  it('with nobody checked in, picks the next arrival, not the furthest one', () => {
    const stays = [
      { id: 'far', status: 'confirmed', check_in_date: '2027-05-10' },
      { id: 'soon', status: 'confirmed', check_in_date: '2026-12-20' },
      { id: 'past', status: 'confirmed', check_in_date: '2026-11-01' },
    ]
    expect(pickCurrentStay(stays, today)?.id).toBe('soon')
  })
  it('falls back to the latest past arrival, and to nothing', () => {
    expect(pickCurrentStay([
      { id: 'a', status: 'confirmed', check_in_date: '2026-10-01' },
      { id: 'b', status: 'confirmed', check_in_date: '2026-11-01' },
    ], today)?.id).toBe('b')
    expect(pickCurrentStay([], today)).toBeNull()
    expect(pickCurrentStay(null, today)).toBeNull()
  })
})

describe('paidExtrasAsPayments', () => {
  it('lists paid extras as confirmed payments and leaves out pay-later ones', () => {
    const rows = paidExtrasAsPayments([
      { id: 'c1', description: 'Laundry', amount: 9500, payment_method: 'momo', paid: true, created_at: '2026-12-10T10:00:00Z' },
      { id: 'c2', description: 'Minibar', amount: 2000, payment_method: null, paid: false, created_at: '2026-12-11T10:00:00Z' },
      { id: 'c3', description: 'Water', amount: 500, payment_method: null, paid: true, created_at: '2026-12-12T10:00:00Z' },
    ])
    expect(rows.map((r) => [r.id, r.amount, r.method, r.status])).toEqual([
      ['charge-c1', 9500, 'momo', 'success'],
      ['charge-c3', 500, 'cash', 'success'],
    ])
    expect(rows[0].reference).toBe('Laundry')
  })
})

describe('pendingBankDraftTotal', () => {
  it('adds up only bank transfers still waiting for approval', () => {
    expect(pendingBankDraftTotal([
      { amount: 225000, method: 'bank_draft', status: 'pending' },
      { amount: 10000, method: 'bank_draft', status: 'failed' },
      { amount: 50000, method: 'cash', status: 'success' },
    ])).toBe(225000)
    expect(pendingBankDraftTotal(undefined)).toBe(0)
  })
})

describe('monthlyRecurringIncome', () => {
  it('leaves out trials and spreads longer plans over their months', () => {
    expect(monthlyRecurringIncome([
      { status: 'active', amount: 29900, billing_interval: 'monthly' },
      { status: 'active', amount: 120000, billing_interval: 'annual' },
      { status: 'trialing', amount: 29900, billing_interval: 'monthly' },
      { status: 'past_due', amount: 29900, billing_interval: 'monthly' },
    ])).toBe(29900 + 10000)
  })
})
