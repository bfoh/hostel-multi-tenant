import { describe, expect, it } from 'vitest'
import { stayIsOver } from '@/lib/bookings/stay-over'

describe('stayIsOver', () => {
  const today = '2026-12-15'
  it('is over once checked out', () => {
    expect(stayIsOver('checked_out', '2027-01-01', today)).toBe(true)
  })
  it('is over for a checked-in guest on or after their check-out date', () => {
    expect(stayIsOver('checked_in', '2026-12-15', today)).toBe(true)
    expect(stayIsOver('checked_in', '2026-12-01', today)).toBe(true)
  })
  it('is not over while the stay runs, or for a booking only confirmed', () => {
    expect(stayIsOver('checked_in', '2026-12-16', today)).toBe(false)
    expect(stayIsOver('checked_in', null, today)).toBe(false)
    expect(stayIsOver('confirmed', '2026-12-01', today)).toBe(false)
    expect(stayIsOver('cancelled', '2026-12-01', today)).toBe(false)
  })
})
