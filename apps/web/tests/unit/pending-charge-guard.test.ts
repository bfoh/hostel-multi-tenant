import { describe, it, expect, vi } from 'vitest'
import {
  checkEarlierCharge,
  decodePendingCharge,
  encodePendingCharge,
  PENDING_CHARGE_MAX_AGE_S,
} from '@/lib/payments/pending-charge-guard'

const NOW = 1_800_000_000_000
const cookie = (over: Partial<{ ref: string; bookingId: string; at: number }> = {}) =>
  encodePendingCharge({ ref: 'ACA-2026-1-111', bookingId: 'b1', at: NOW - 60_000, ...over })
const paystack = (status: string) => async () => ({ status: true, data: { status } })

describe('pending charge guard: no second charge while the last is waiting', () => {
  it('blocks while mobile money is still waiting for approval', async () => {
    for (const s of ['ongoing', 'pending', 'processing', 'queued']) {
      expect(await checkEarlierCharge(cookie(), 'b1', paystack(s), NOW)).toBe('pending')
    }
  })

  it('blocks when the last charge already went through but is not recorded yet', async () => {
    expect(await checkEarlierCharge(cookie(), 'b1', paystack('success'), NOW)).toBe('paid')
  })

  it('allows a new charge after the last one failed or was abandoned', async () => {
    for (const s of ['failed', 'abandoned', 'reversed']) {
      expect(await checkEarlierCharge(cookie(), 'b1', paystack(s), NOW)).toBe('none')
    }
    // Unknown reference: Paystack answers status false.
    expect(await checkEarlierCharge(cookie(), 'b1', async () => ({ status: false, message: 'not found' }), NOW)).toBe('none')
  })

  it('plays safe when Paystack cannot be reached', async () => {
    expect(await checkEarlierCharge(cookie(), 'b1', async () => { throw new Error('down') }, NOW)).toBe('unknown')
    expect(await checkEarlierCharge(cookie(), 'b1', async () => null, NOW)).toBe('unknown')
  })

  it('ignores no cookie, another booking, an old charge or a garbled cookie, without asking Paystack', async () => {
    const verify = vi.fn(paystack('pending'))
    expect(await checkEarlierCharge(undefined, 'b1', verify, NOW)).toBe('none')
    expect(await checkEarlierCharge(cookie({ bookingId: 'b2' }), 'b1', verify, NOW)).toBe('none')
    expect(await checkEarlierCharge(cookie({ at: NOW - PENDING_CHARGE_MAX_AGE_S * 1000 - 1 }), 'b1', verify, NOW)).toBe('none')
    expect(await checkEarlierCharge('not-base64-json', 'b1', verify, NOW)).toBe('none')
    expect(verify).not.toHaveBeenCalled()
  })

  it('round-trips the cookie value', () => {
    const c = { ref: 'R-1', bookingId: 'b1', at: NOW }
    expect(decodePendingCharge(encodePendingCharge(c))).toEqual(c)
  })
})
