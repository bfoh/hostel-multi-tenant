import { describe, expect, it } from 'vitest'
import { computeNextDue, scheduleNextDue, timingChanged } from '@/lib/data/pm-schedules-shared'

describe('scheduleNextDue', () => {
  it('puts a new schedule\'s first work order on the start date, not one period later', () => {
    expect(scheduleNextDue({ start_date: '2027-01-10', frequency: 'monthly', interval_value: 1 })).toBe('2027-01-10')
    expect(scheduleNextDue({ start_date: '2027-01-10', frequency: 'weekly', interval_value: 2, last_run_date: null })).toBe('2027-01-10')
  })

  it('after a run, gives the next date of the series after the last run', () => {
    expect(scheduleNextDue({ start_date: '2027-01-10', frequency: 'monthly', interval_value: 1, last_run_date: '2027-01-10' })).toBe('2027-02-10')
    expect(scheduleNextDue({ start_date: '2027-01-10', frequency: 'monthly', interval_value: 1, last_run_date: '2027-03-10' })).toBe('2027-04-10')
  })

  it('recalculates when the timing is edited', () => {
    // Ran on 10 Jan as a monthly; switched to weekly from the same start.
    expect(scheduleNextDue({ start_date: '2027-01-10', frequency: 'weekly', interval_value: 1, last_run_date: '2027-01-10' })).toBe('2027-01-17')
    // Start moved later than the last run: next is the new start.
    expect(scheduleNextDue({ start_date: '2027-03-01', frequency: 'monthly', interval_value: 1, last_run_date: '2027-01-10' })).toBe('2027-03-01')
  })

  it('keeps month-end dates without drifting', () => {
    const s = { start_date: '2027-01-31', frequency: 'monthly' as const, interval_value: 1 }
    expect(scheduleNextDue({ ...s, last_run_date: '2027-01-31' })).toBe('2027-02-28')
    expect(scheduleNextDue({ ...s, last_run_date: '2027-02-28' })).toBe('2027-03-31')
  })
})

describe('computeNextDue', () => {
  it('steps each frequency in whole days or months', () => {
    expect(computeNextDue('2027-01-10', 'daily', 1)).toBe('2027-01-11')
    expect(computeNextDue('2027-01-10', 'fortnightly', 1)).toBe('2027-01-24')
    expect(computeNextDue('2027-01-10', 'quarterly', 1)).toBe('2027-04-10')
    expect(computeNextDue('2027-01-10', 'biannual', 1)).toBe('2027-07-10')
    expect(computeNextDue('2027-01-10', 'annual', 2)).toBe('2029-01-10')
    expect(computeNextDue('2028-01-31', 'monthly', 1)).toBe('2028-02-29')
  })
})

describe('timingChanged', () => {
  const current = { frequency: 'monthly' as const, interval_value: 1, start_date: '2027-01-10' }
  it('is false when only other fields (or the same timing) are sent', () => {
    expect(timingChanged(current, {})).toBe(false)
    expect(timingChanged(current, { frequency: 'monthly', interval_value: 1, start_date: '2027-01-10' })).toBe(false)
  })
  it('is true when frequency, interval or start changes', () => {
    expect(timingChanged(current, { frequency: 'weekly' })).toBe(true)
    expect(timingChanged(current, { interval_value: 2 })).toBe(true)
    expect(timingChanged(current, { start_date: '2027-02-01' })).toBe(true)
  })
})
