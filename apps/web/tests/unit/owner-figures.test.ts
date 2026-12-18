import { describe, expect, it } from 'vitest'
import { bookedNightsValue, bookedRoomNights, bookingNightlyPrice } from '@/lib/data/period-math'
import { pendingPaymentWording } from '@/lib/audit-wording'
import { ARRIVAL_STATUSES, isArrivalOn } from '@/lib/bookings/arrivals'
import { memberIdentity } from '@/lib/admin/member-identity'

const stay = (over: Partial<Parameters<typeof bookingNightlyPrice>[0]> = {}) => ({
  room_id: 'r1',
  check_in_date: '2026-12-01',
  check_out_date: '2026-12-05' as string | null,
  final_amount: 40_000,
  rate_per_unit: 10_000,
  rate_unit: 'night',
  ...over,
})

describe('bookingNightlyPrice', () => {
  it('is the booking total over its nights', () => {
    expect(bookingNightlyPrice(stay())).toBe(10_000)
  })

  it('turns a semester rate into a night when there is no check-out', () => {
    expect(bookingNightlyPrice(stay({ check_out_date: null, rate_per_unit: 120_000, rate_unit: 'semester' }))).toBe(1_000)
  })
})

describe('bookedNightsValue (rate per room night)', () => {
  it('counts only the nights inside the window', () => {
    // 4-night stay at 100 a night, window holds 2 of them.
    expect(bookedNightsValue([stay()], '2026-12-03', '2026-12-10')).toBe(20_000)
  })

  it('comes from the price, so a semester paid up front gives a normal rate', () => {
    const semester = stay({ check_in_date: '2026-09-01', check_out_date: '2026-12-30', final_amount: 120 * 5_000 })
    const value = bookedNightsValue([semester], '2026-12-01', '2026-12-08')
    const nights = bookedRoomNights([semester], '2026-12-01', '2026-12-08')
    expect(Math.round(value / nights)).toBe(5_000)
  })

  it('adds every guest sharing a room, against the room counted once', () => {
    const a = stay()
    const b = stay({ final_amount: 20_000 })
    const value = bookedNightsValue([a, b], '2026-12-01', '2026-12-05')
    const nights = bookedRoomNights([a, b], '2026-12-01', '2026-12-05')
    expect(nights).toBe(4)
    expect(value / nights).toBe(15_000)
  })

  it('leaves out stays with no room', () => {
    expect(bookedNightsValue([stay({ room_id: null })], '2026-12-01', '2026-12-05')).toBe(0)
  })
})

describe('pendingPaymentWording', () => {
  it('calls a bank transfer waiting for approval "submitted", not "recorded"', () => {
    expect(pendingPaymentWording({
      action: 'payment.recorded',
      description: 'Payment of GHS 500.00 recorded via bank_draft',
      new_values: { amount: 50_000, method: 'bank_draft', status: 'pending' },
    })).toEqual({
      label: 'Bank transfer submitted',
      description: 'Bank transfer of GHS 500.00 submitted, waiting for approval',
    })
  })

  it('leaves a successful payment alone', () => {
    expect(pendingPaymentWording({
      action: 'payment.recorded',
      description: 'Payment of GHS 500.00 recorded via cash',
      new_values: { amount: 50_000, method: 'cash', status: 'success' },
    })).toBeNull()
  })

  it('says a pending mobile money charge is not confirmed yet', () => {
    expect(pendingPaymentWording({
      action: 'payment.recorded',
      description: 'x',
      new_values: { amount: 1_000, method: 'momo', status: 'pending' },
    })?.description).toBe('Payment of GHS 10.00 started by mobile money, not yet confirmed')
  })

  it('ignores other actions', () => {
    expect(pendingPaymentWording({ action: 'booking.created', description: 'x', new_values: { status: 'pending' } })).toBeNull()
  })
})

describe('isArrivalOn', () => {
  it('matches the daily report rule (migration 163)', () => {
    expect([...ARRIVAL_STATUSES]).toEqual(['pending_payment', 'pending_confirmation', 'confirmed', 'checked_in', 'checked_out'])
  })

  it('counts held and unconfirmed guests due today', () => {
    expect(isArrivalOn({ check_in_date: '2026-12-18', status: 'pending_payment' }, '2026-12-18')).toBe(true)
    expect(isArrivalOn({ check_in_date: '2026-12-18', status: 'pending_confirmation' }, '2026-12-18')).toBe(true)
  })

  it('leaves out cancelled bookings and other days', () => {
    expect(isArrivalOn({ check_in_date: '2026-12-18', status: 'cancelled' }, '2026-12-18')).toBe(false)
    expect(isArrivalOn({ check_in_date: '2026-12-19', status: 'confirmed' }, '2026-12-18')).toBe(false)
  })
})

describe('memberIdentity', () => {
  it('reads a name and email from the account', () => {
    expect(memberIdentity({ email: 'ama@example.com', user_metadata: { first_name: 'Ama', last_name: 'Owusu' } }))
      .toEqual({ name: 'Ama Owusu', email: 'ama@example.com' })
  })

  it('falls back to full_name, and to nothing', () => {
    expect(memberIdentity({ email: null, user_metadata: { full_name: 'Kofi' } })).toEqual({ name: 'Kofi', email: null })
    expect(memberIdentity(null)).toEqual({ name: null, email: null })
  })
})
