/**
 * When scheduled reports go out (06:00 Ghana time = UTC) and which days
 * each one covers.
 */
import { describe, expect, it } from 'vitest'

import { computeNextRun, reportPeriod } from '@/lib/reports/schedule-time'

const at = (iso: string) => new Date(iso)

describe('computeNextRun', () => {
  it('daily: today at 06:00 when still ahead, else tomorrow', () => {
    expect(computeNextRun('daily', null, null, at('2026-12-18T05:59:00Z')).toISOString()).toBe('2026-12-18T06:00:00.000Z')
    expect(computeNextRun('daily', null, null, at('2026-12-18T06:00:00Z')).toISOString()).toBe('2026-12-19T06:00:00.000Z')
    expect(computeNextRun('daily', null, null, at('2026-12-31T22:00:00Z')).toISOString()).toBe('2027-01-01T06:00:00.000Z')
  })

  it('weekly: the next chosen weekday, Monday by default', () => {
    // 18 Dec 2026 is a Friday.
    expect(computeNextRun('weekly', 1, null, at('2026-12-18T10:00:00Z')).toISOString()).toBe('2026-12-21T06:00:00.000Z')
    expect(computeNextRun('weekly', undefined, null, at('2026-12-18T10:00:00Z')).toISOString()).toBe('2026-12-21T06:00:00.000Z')
    // Same weekday: before 06:00 is today, after is a week on.
    expect(computeNextRun('weekly', 5, null, at('2026-12-18T05:00:00Z')).toISOString()).toBe('2026-12-18T06:00:00.000Z')
    expect(computeNextRun('weekly', 5, null, at('2026-12-18T07:00:00Z')).toISOString()).toBe('2026-12-25T06:00:00.000Z')
  })

  it('monthly: later this month when the day is ahead, else next month', () => {
    expect(computeNextRun('monthly', null, 20, at('2026-12-18T10:00:00Z')).toISOString()).toBe('2026-12-20T06:00:00.000Z')
    expect(computeNextRun('monthly', null, 1, at('2026-12-18T10:00:00Z')).toISOString()).toBe('2027-01-01T06:00:00.000Z')
    expect(computeNextRun('monthly', null, 18, at('2026-12-18T06:00:00Z')).toISOString()).toBe('2027-01-18T06:00:00.000Z')
  })

  it('always lands strictly after the time it was asked from', () => {
    const from = at('2026-03-01T06:00:00Z')
    for (const f of ['daily', 'weekly', 'monthly'] as const) {
      for (let d = 0; d < 7; d++) {
        expect(computeNextRun(f, d, d + 1, from).getTime()).toBeGreaterThan(from.getTime())
      }
    }
  })
})

describe('reportPeriod', () => {
  const run = at('2026-12-18T06:00:00Z')
  it('covers yesterday and today for daily, including today', () => {
    expect(reportPeriod('daily', run)).toEqual({ from: '2026-12-17', to: '2026-12-18' })
  })
  it('covers the last 7 days for weekly', () => {
    expect(reportPeriod('weekly', run)).toEqual({ from: '2026-12-11', to: '2026-12-18' })
  })
  it('covers a month back for monthly, across the year end', () => {
    expect(reportPeriod('monthly', run)).toEqual({ from: '2026-11-18', to: '2026-12-18' })
    expect(reportPeriod('monthly', at('2027-01-05T06:00:00Z'))).toEqual({ from: '2026-12-05', to: '2027-01-05' })
  })
})
