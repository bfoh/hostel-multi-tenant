import { describe, expect, it } from 'vitest'
import {
  bookedRoomNights,
  cappedPct,
  percentChange,
  roomsInUseByNight,
  samePeriodLastMonth,
} from '@/lib/data/period-math'

describe('samePeriodLastMonth', () => {
  it('compares 1–18 Dec with 1–18 Nov', () => {
    const { from, to } = samePeriodLastMonth(new Date('2026-12-18T15:00:00Z'))
    expect(from.toISOString()).toBe('2026-11-01T00:00:00.000Z')
    expect(to.toISOString()).toBe('2026-11-19T00:00:00.000Z')
  })

  it('caps at the end of a shorter month', () => {
    const { from, to } = samePeriodLastMonth(new Date('2027-03-31T08:00:00Z'))
    expect(from.toISOString()).toBe('2027-02-01T00:00:00.000Z')
    expect(to.toISOString()).toBe('2027-03-01T00:00:00.000Z')
  })

  it('crosses the year', () => {
    const { from, to } = samePeriodLastMonth(new Date('2027-01-05T00:00:00Z'))
    expect(from.toISOString()).toBe('2026-12-01T00:00:00.000Z')
    expect(to.toISOString()).toBe('2026-12-06T00:00:00.000Z')
  })
})

describe('percentChange', () => {
  it('is 0 with nothing to compare', () => expect(percentChange(500, 0)).toBe(0))
  it('works out the change', () => expect(percentChange(150, 100)).toBe(50))
})

describe('roomsInUseByNight', () => {
  it('counts a shared room once however many beds are taken', () => {
    const nights = roomsInUseByNight(
      [
        { room_id: 'r1', check_in_date: '2026-12-01', check_out_date: '2026-12-03' },
        { room_id: 'r1', check_in_date: '2026-12-01', check_out_date: '2026-12-03' },
        { room_id: 'r1', check_in_date: '2026-12-02', check_out_date: '2026-12-05' },
        { room_id: 'r2', check_in_date: '2026-12-02', check_out_date: '2026-12-03' },
      ],
      '2026-12-01',
      '2026-12-04',
    )
    expect(Object.fromEntries(nights)).toEqual({
      '2026-12-01': 1,
      '2026-12-02': 2,
      '2026-12-03': 1,
    })
  })

  it('does not count the check-out night, runs on stays with no end, skips stays with no room', () => {
    const nights = roomsInUseByNight(
      [
        { room_id: 'r1', check_in_date: '2026-11-20', check_out_date: '2026-12-02' },
        { room_id: 'r2', check_in_date: '2026-12-02', check_out_date: null },
        { room_id: null, check_in_date: '2026-12-01', check_out_date: '2026-12-09' },
      ],
      '2026-12-01',
      '2026-12-04',
    )
    expect(Object.fromEntries(nights)).toEqual({
      '2026-12-01': 1,
      '2026-12-02': 1,
      '2026-12-03': 1,
    })
  })

  it('never shows more rooms than there are, so occupancy stays at or under 100%', () => {
    const stays = Array.from({ length: 40 }, () => ({
      room_id: 'r1', check_in_date: '2026-12-01', check_out_date: '2026-12-08',
    }))
    expect(bookedRoomNights(stays, '2026-12-01', '2026-12-08')).toBe(7)
    expect(cappedPct(7, 7)).toBe(100)
  })
})

describe('cappedPct', () => {
  it('is 0 with no rooms', () => expect(cappedPct(3, 0)).toBe(0))
  it('caps at 100', () => expect(cappedPct(30, 24)).toBe(100))
  it('rounds', () => expect(cappedPct(20, 24)).toBe(83))
})
