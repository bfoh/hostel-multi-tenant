/**
 * Unusual-activity alerts: a rule that already alerted in the last day is
 * not saved or texted again, and the owner text is plain.
 */
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }))
vi.mock('@/lib/data/booking-finance', () => ({}))

import { anomalySmsBody, withoutRecentlyAlerted, type AnomalyResult } from '@/lib/anomaly-detector'

const alert = (ruleId: string, severity: string, message = `msg ${ruleId}`): AnomalyResult => ({
  tenantId: 't1', metric: 'revenue_drop', severity, message, details: {}, ruleId,
})

describe('withoutRecentlyAlerted', () => {
  it('drops rules that alerted recently and keeps the rest', () => {
    const out = withoutRecentlyAlerted([alert('r1', 'warning'), alert('r2', 'critical')], ['r1'])
    expect(out.map((a) => a.ruleId)).toEqual(['r2'])
  })
  it('keeps everything when nothing alerted recently', () => {
    expect(withoutRecentlyAlerted([alert('r1', 'warning')], [])).toHaveLength(1)
  })
})

describe('anomalySmsBody', () => {
  it('lists urgent items first, then checks, with no emoji', () => {
    const body = anomalySmsBody('Acacia Court', [alert('r1', 'warning', 'Occupancy below 40%'), alert('r2', 'critical', 'No payments for 3 days')])!
    expect(body.split('\n')).toEqual([
      'Unusual activity at Acacia Court:',
      'Urgent: No payments for 3 days',
      'Check: Occupancy below 40%',
      'Open Beddilo for details.',
    ])
    expect(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(body)).toBe(false)
  })
  it('sends nothing for information-only alerts', () => {
    expect(anomalySmsBody('Acacia Court', [alert('r1', 'info')])).toBeNull()
  })
  it('stays within three text messages', () => {
    const many = Array.from({ length: 30 }, (_, i) => alert(`r${i}`, 'critical', 'x'.repeat(40)))
    expect(anomalySmsBody('Acacia Court', many)!.length).toBeLessThanOrEqual(459)
  })
})
