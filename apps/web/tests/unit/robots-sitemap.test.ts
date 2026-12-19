/**
 * Regression tests for the marketplace being hidden from search engines.
 * robots.ts and sitemap.ts compared the request host with the raw
 * NEXT_PUBLIC_APP_DOMAIN, while middleware reads APP_DOMAIN first and strips
 * a protocol or trailing slash (bareRootDomain). Any of those differences
 * made the live marketplace serve "Disallow: /" and a sitemap with a single
 * property-style /book entry. Both now classify the host as middleware does.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let requestHost = ''

vi.mock('next/headers', () => ({
  headers: async () => new Map<string, string>([['host', requestHost]]),
}))

vi.mock('@/lib/directory', () => ({
  searchListings: async ({ businessType }: { businessType: string }) => ({
    listings: businessType === 'hostel' || businessType === 'all'
      ? [{ slug: 'unity-hall', address_city: 'accra', address_region: 'Greater Accra' }]
      : [],
    total: businessType === 'hostel' ? 1 : 0,
  }),
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => {
    throw new Error('property sitemap must not be built for a marketplace host')
  },
}))

const { default: robots } = await import('@/app/robots')
const { default: sitemap } = await import('@/app/sitemap')

const ENV_KEYS = ['APP_DOMAIN', 'NEXT_PUBLIC_APP_DOMAIN'] as const
const saved: Record<string, string | undefined> = {}

beforeEach(() => {
  for (const k of ENV_KEYS) saved[k] = process.env[k]
  // The production shape: the server-only setting names the marketplace
  // domain, the public one names something else.
  process.env.APP_DOMAIN = 'gh-hostels.com'
  process.env.NEXT_PUBLIC_APP_DOMAIN = 'app.example-other.com'
})

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})

function disallowsEverything(result: Awaited<ReturnType<typeof robots>>): boolean {
  const rules = Array.isArray(result.rules) ? result.rules : [result.rules]
  return rules.some((r) => r.userAgent === '*' && (r.disallow === '/' || (Array.isArray(r.disallow) && r.disallow.includes('/'))))
}

describe('robots.txt', () => {
  it.each(['gh-hostels.com', 'www.gh-hostels.com', 'hostels.gh-hostels.com'])(
    'lets crawlers index the marketplace on %s',
    async (host) => {
      requestHost = host
      const result = await robots()
      expect(disallowsEverything(result)).toBe(false)
      const rules = Array.isArray(result.rules) ? result.rules : [result.rules]
      expect(rules[0].disallow).toEqual(expect.arrayContaining(['/api/', '/dashboard', '/admin']))
    },
  )

  it('never gives a crawler its own group, which would skip the private-path rules', async () => {
    requestHost = 'gh-hostels.com'
    const result = await robots()
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules]
    expect(rules.map((r) => r.userAgent)).toEqual(['*'])
  })

  it('names the current domain\'s sitemap and no Host line', async () => {
    requestHost = 'www.gh-hostels.com'
    const result = await robots()
    expect(result.sitemap).toBe('https://gh-hostels.com/sitemap.xml')
    expect(result.host).toBeUndefined()
  })

  it.each(['app.gh-hostels.com', 'unity.hostels.gh-hostels.com', 'unityhostel.com'])(
    'lets crawlers reach %s, so they see its pages\' noindex, with no sitemap',
    async (host) => {
      requestHost = host
      const result = await robots()
      expect(disallowsEverything(result)).toBe(false)
      const rules = Array.isArray(result.rules) ? result.rules : [result.rules]
      expect(rules[0].disallow).toEqual(expect.arrayContaining(['/api/', '/dashboard']))
      expect(result.sitemap).toBeUndefined()
    },
  )
})

describe('domain setting written as a URL', () => {
  it('still recognises the marketplace when the public setting has a protocol', async () => {
    delete process.env.APP_DOMAIN
    process.env.NEXT_PUBLIC_APP_DOMAIN = 'https://gh-hostels.com/'
    requestHost = 'gh-hostels.com'
    expect(disallowsEverything(await robots())).toBe(false)
  })
})

describe('during a move to a new domain', () => {
  it('keeps the old marketplace crawlable, so search engines can follow its redirects', async () => {
    process.env.APP_DOMAIN = 'beddilo.com'
    process.env.NEXT_PUBLIC_LEGACY_APP_DOMAINS = 'gh-hostels.com'
    try {
      requestHost = 'gh-hostels.com'
      expect(disallowsEverything(await robots())).toBe(false)
      requestHost = 'beddilo.com'
      expect(disallowsEverything(await robots())).toBe(false)
    } finally {
      delete process.env.NEXT_PUBLIC_LEGACY_APP_DOMAINS
    }
  })
})

describe('sitemap.xml', () => {
  it('lists the marketplace pages and every listed property on the marketplace host', async () => {
    requestHost = 'gh-hostels.com'
    const urls = (await sitemap()).map((e) => e.url)
    expect(urls).toEqual(expect.arrayContaining([
      'https://gh-hostels.com/',
      'https://gh-hostels.com/hostels',
      'https://gh-hostels.com/listing/unity-hall',
    ]))
    expect(urls.some((u) => u.includes('#'))).toBe(false)
    expect(urls).not.toContain('https://gh-hostels.com/book')
  })

  it('lists kinds of stay, towns and regions that have listings, by their landing addresses, once each', async () => {
    requestHost = 'gh-hostels.com'
    const urls = (await sitemap()).map((e) => e.url)
    expect(urls).toEqual(expect.arrayContaining([
      'https://gh-hostels.com/stays',
      'https://gh-hostels.com/hostels/accra',
      'https://gh-hostels.com/stays/accra',
      'https://gh-hostels.com/hostels/greater-accra-region',
    ]))
    // No hotels or apartments listed: their empty pages are left out.
    expect(urls.some((u) => /^\/(hotels|apartments)(\/|$)/.test(new URL(u).pathname))).toBe(false)
    expect(new Set(urls).size).toBe(urls.length)
  })

  it('is valid XML: no query strings or characters that need escaping', async () => {
    requestHost = 'gh-hostels.com'
    for (const { url } of await sitemap()) expect(url).not.toMatch(/[?&<>"']/)
  })

  it('stamps no made-up change dates or priorities', async () => {
    requestHost = 'gh-hostels.com'
    for (const entry of await sitemap()) {
      expect(entry).toEqual({ url: entry.url })
    }
  })

  it("lists nothing on a property's own host, whose pages stay out of search", async () => {
    requestHost = 'unity.hostels.gh-hostels.com'
    expect(await sitemap()).toEqual([])
  })
})
