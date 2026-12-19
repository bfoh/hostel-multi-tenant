import { afterEach, describe, expect, it, vi } from 'vitest'

import { trialBillingUrl } from '@/lib/trial/emails'

describe('trial emails', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('links to the property’s billing page even when the domain setting carries https://', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_DOMAIN', 'https://gh-hostels.com')
    expect(trialBillingUrl('amp-lodge')).toBe('https://amp-lodge.gh-hostels.com/settings/billing')
  })
})
