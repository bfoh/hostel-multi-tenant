import { cache } from 'react'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * The founding owner offer (migration 166): the first 25 new properties get
 * a 90-day trial, free setup and their price held for 12 months after the
 * trial. The database decides who gets a seat; this only reads how many are
 * left so the pages say the right thing.
 */
export const FOUNDING_SEATS = 25
export const FOUNDING_TRIAL_DAYS = 90
export const STANDARD_TRIAL_DAYS = 30
export const PRICE_LOCK_MONTHS = 12

export type TrialOffer = {
  /** Founding seats remain: new signups get the founding terms. */
  founding: boolean
  seatsLeft: number
  trialDays: number
}

const CLOSED: TrialOffer = { founding: false, seatsLeft: 0, trialDays: STANDARD_TRIAL_DAYS }

/**
 * Once per request. If the count can't be read, the pages promise the
 * standard trial, never more than the database would give.
 */
export const getTrialOffer = cache(async (): Promise<TrialOffer> => {
  try {
    const { data, error } = await (createAdminClient() as any).rpc('founding_seats_left')
    if (error || typeof data !== 'number') return CLOSED
    return data > 0 ? { founding: true, seatsLeft: data, trialDays: FOUNDING_TRIAL_DAYS } : CLOSED
  } catch {
    return CLOSED
  }
})

/** "Free for 90 days, no card needed" and the like. */
export function freeForPhrase(offer: TrialOffer): string {
  return `Free for ${offer.trialDays} days, no card needed`
}
