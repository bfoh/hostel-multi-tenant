/**
 * Unit tests for searchListings() (lib/directory.ts) — specifically that
 * it actually filters by business_type, the core piece of plumbing that
 * lets one query implementation serve both the hostel and hotel
 * marketplaces without one vertical's listings leaking into the other's
 * directory. createAdminClient is mocked so this runs with no network/DB
 * access — only the query-shaping logic is under test (the underlying
 * .eq('business_type', …) filter is exercised for real against a live
 * Postgres in tests/db/business-type.test.ts's constraint coverage).
 */
import { describe, expect, it, vi } from 'vitest'

interface RecordedCall {
  op: string
  args: unknown[]
}

function createFakeQuery(rows: unknown[]) {
  const calls: RecordedCall[] = []
  const chain: any = {}
  for (const op of ['select', 'eq', 'in', 'ilike', 'or', 'order', 'gte']) {
    chain[op] = (...args: unknown[]) => {
      calls.push({ op, args })
      return chain
    }
  }
  chain.limit = (...args: unknown[]) => {
    calls.push({ op: 'limit', args })
    return Promise.resolve({ data: rows, error: null })
  }
  // The free-beds lookup awaits the query without .limit().
  chain.then = (resolve: (v: unknown) => void) => resolve({ data: rows, error: null })
  return { chain, calls }
}

const queries: { chain: any; calls: RecordedCall[] }[] = []
/** Rows the next fake query resolves with (reset to [] after each use). */
let nextRows: unknown[] = []
/** Rows room_occupancy_v resolves with. */
let occupancyRows: unknown[] = []
/** Rows rate_overrides resolves with. */
let overrideRows: unknown[] = []
const tables: string[] = []

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      tables.push(table)
      if (table === 'rate_overrides') {
        const q = createFakeQuery(overrideRows)
        return q.chain
      }
      if (table === 'room_occupancy_v') {
        const q = createFakeQuery(occupancyRows)
        queries.push(q)
        return q.chain
      }
      const q = createFakeQuery(nextRows)
      nextRows = []
      queries.push(q)
      return q.chain
    },
  }),
}))

const { searchListings, cleanSearchText } = await import('@/lib/directory')

const baseTenant = {
  tagline: null, logo_url: null, hero_image_url: null, primary_color: null,
  address_city: 'Accra', address_region: 'Greater Accra', accommodation_type: 'hotel',
}
const room = (rate: number) => ({ base_rate: rate, rate_unit: 'semester', is_active: true, image_urls: [], sort_order: 0 })

describe('searchListings', () => {
  it('filters by the requested business_type', async () => {
    queries.length = 0
    await searchListings({ businessType: 'hotel' })

    const calls = queries[0].calls
    expect(calls).toContainEqual({ op: 'eq', args: ['business_type', 'hotel'] })
  })

  it('uses a different filter value for the other vertical', async () => {
    queries.length = 0
    await searchListings({ businessType: 'hostel' })

    const calls = queries[0].calls
    expect(calls).toContainEqual({ op: 'eq', args: ['business_type', 'hostel'] })
    expect(calls).not.toContainEqual({ op: 'eq', args: ['business_type', 'hotel'] })
  })

  it('splits hotel vs apartment within the same business_type=hotel pool via accommodation_type', async () => {
    queries.length = 0
    await searchListings({ businessType: 'hotel' })
    const hotelCalls = queries[0].calls
    expect(hotelCalls).toContainEqual({ op: 'eq', args: ['business_type', 'hotel'] })
    expect(hotelCalls).toContainEqual({ op: 'eq', args: ['accommodation_type', 'hotel'] })

    queries.length = 0
    await searchListings({ businessType: 'apartment' })
    const apartmentCalls = queries[0].calls
    expect(apartmentCalls).toContainEqual({ op: 'eq', args: ['business_type', 'hotel'] })
    expect(apartmentCalls).toContainEqual({ op: 'eq', args: ['accommodation_type', 'apartment'] })
    expect(apartmentCalls).not.toContainEqual({ op: 'eq', args: ['accommodation_type', 'hotel'] })
  })

  it('never filters accommodation_type for the hostel vertical', async () => {
    queries.length = 0
    await searchListings({ businessType: 'hostel' })

    const calls = queries[0].calls
    expect(calls.some((c) => c.op === 'eq' && c.args[0] === 'accommodation_type')).toBe(false)
  })

  it('still applies the existing visibility filters alongside business_type', async () => {
    queries.length = 0
    await searchListings({ businessType: 'hostel' })

    const calls = queries[0].calls
    expect(calls).toContainEqual({ op: 'eq', args: ['listed_publicly', true] })
    expect(calls).toContainEqual({ op: 'in', args: ['status', ['trial', 'active', 'trial_expired']] })
  })

  it('applies city/region/q filters on top of business_type when provided', async () => {
    queries.length = 0
    await searchListings({ businessType: 'hotel', city: 'Accra', region: 'Greater Accra', q: 'Alisa' })

    const calls = queries[0].calls
    expect(calls).toContainEqual({ op: 'ilike', args: ['address_city', '%Accra%'] })
    expect(calls).toContainEqual({ op: 'eq', args: ['address_region', 'Greater Accra'] })
    expect(calls).toContainEqual({ op: 'ilike', args: ['name', '%Alisa%'] })
  })

  it("reports the billing unit of the cheapest room type alongside from_rate", async () => {
    const tenant = {
      slug: 'acacia', name: 'Acacia', tagline: null, logo_url: null, hero_image_url: null,
      primary_color: null, address_city: 'Accra', address_region: 'Greater Accra',
      business_type: 'hostel', created_at: '2026-01-01',
    }
    nextRows = [
      {
        ...tenant, id: 't1',
        room_categories: [
          { base_rate: 450000, rate_unit: 'semester', is_active: true, image_urls: [], sort_order: 0 },
          { base_rate: 25000, rate_unit: 'night', is_active: true, image_urls: [], sort_order: 1 },
        ],
      },
      {
        ...tenant, id: 't2', slug: 'baobab', name: 'Baobab',
        room_categories: [
          { base_rate: 300000, rate_unit: 'semester', is_active: true, image_urls: [], sort_order: 0 },
        ],
      },
    ]

    const { listings } = await searchListings({ businessType: 'hostel' })
    const bySlug = Object.fromEntries(listings.map((l) => [l.slug, l]))

    expect(bySlug.acacia.from_rate).toBe(25000)
    expect(bySlug.acacia.from_rate_unit).toBe('night')
    expect(bySlug.baobab.from_rate).toBe(300000)
    expect(bySlug.baobab.from_rate_unit).toBe('semester')
  })

  it('searches every kind of stay for "all", with no business_type filter', async () => {
    queries.length = 0
    await searchListings({ businessType: 'all' })

    const calls = queries[0].calls
    expect(calls.some((c) => c.op === 'eq' && (c.args[0] === 'business_type' || c.args[0] === 'accommodation_type'))).toBe(false)
    expect(calls).toContainEqual({ op: 'eq', args: ['listed_publicly', true] })
  })

  it('matches the "where" text against the town or the property name', async () => {
    queries.length = 0
    await searchListings({ businessType: 'all', where: 'Kumasi' })

    expect(queries[0].calls).toContainEqual({ op: 'or', args: ['address_city.ilike.*Kumasi*,name.ilike.*Kumasi*'] })
  })

  it('drops characters that would change the or() filter', async () => {
    queries.length = 0
    await searchListings({ businessType: 'hostel', where: 'a),name.eq.x,(b*' })

    const or = queries[0].calls.find((c) => c.op === 'or')!
    expect(or.args[0]).toBe('address_city.ilike.*a name.eq.x b*,name.ilike.*a name.eq.x b*')
  })

  it('skips the where filter when nothing searchable is left', async () => {
    queries.length = 0
    await searchListings({ businessType: 'hostel', where: ' ,() ' })

    expect(queries[0].calls.some((c) => c.op === 'or')).toBe(false)
  })

  it('puts listings with a photo first for the featured sort, newest first within each', async () => {
    nextRows = [
      { ...baseTenant, id: 't1', slug: 'old-photo', name: 'Old photo', business_type: 'hostel', created_at: '2026-01-01', hero_image_url: 'https://x/p.jpg', room_categories: [room(1)] },
      { ...baseTenant, id: 't2', slug: 'new-plain', name: 'New plain', business_type: 'hostel', created_at: '2026-06-01', room_categories: [room(1)] },
      { ...baseTenant, id: 't3', slug: 'newer-photo', name: 'Newer photo', business_type: 'hostel', created_at: '2026-03-01', hero_image_url: 'https://x/q.jpg', room_categories: [room(1)] },
    ]
    const { listings } = await searchListings({ businessType: 'hostel', sort: 'featured' })
    expect(listings.map((l) => l.slug)).toEqual(['newer-photo', 'old-photo', 'new-plain'])
  })

  it("prices cards with today's discounts from Settings → Rates and keeps the usual price to cross out", async () => {
    const today = new Date().toISOString().slice(0, 10)
    nextRows = [
      {
        ...baseTenant, id: 't1', slug: 'acacia', name: 'Acacia', business_type: 'hostel', created_at: '2026-01-01',
        room_categories: [
          { id: 'c1', base_rate: 500000, rate_unit: 'semester', is_active: true, image_urls: [], sort_order: 0 },
          { id: 'c2', base_rate: 450000, rate_unit: 'semester', is_active: true, image_urls: [], sort_order: 1 },
        ],
      },
    ]
    overrideRows = [
      { tenant_id: 't1', id: 'o1', name: 'Early bird', category_id: 'c1', rate_type: 'percent_off', value: '20', starts_on: today, ends_on: today, created_at: 't' },
    ]
    const { listings } = await searchListings({ businessType: 'hostel' })
    overrideRows = []

    // c1 is 4,000 today (20% off 5,000), cheaper than c2's 4,500.
    expect(listings[0]).toMatchObject({ from_rate: 400000, from_rate_was: 500000, deal_percent: 20 })
  })

  it('adds live beds free to hostels when asked, not counting rooms under maintenance or blocked', async () => {
    tables.length = 0
    nextRows = [
      { ...baseTenant, id: 't1', slug: 'acacia', name: 'Acacia', business_type: 'hostel', created_at: '2026-01-01', room_categories: [room(1)] },
      { ...baseTenant, id: 't2', slug: 'lodge', name: 'Lodge', business_type: 'hotel', created_at: '2026-01-01', room_categories: [room(1)] },
    ]
    occupancyRows = [
      { tenant_id: 't1', free_beds: 3, capacity: 4, manual_status: null },
      { tenant_id: 't1', free_beds: 2, capacity: 2, manual_status: 'maintenance' },
      { tenant_id: 't1', free_beds: 1, capacity: 2, manual_status: 'blocked' },
    ]
    const { listings } = await searchListings({ businessType: 'all', withAvailability: true })
    const bySlug = Object.fromEntries(listings.map((l) => [l.slug, l]))

    expect(bySlug.acacia.beds).toEqual({ available: 3, total: 8 })
    expect(bySlug.lodge.beds).toBeUndefined()
    occupancyRows = []
  })

  it('does not look up availability unless asked', async () => {
    tables.length = 0
    nextRows = [{ ...baseTenant, id: 't1', slug: 'acacia', name: 'Acacia', business_type: 'hostel', created_at: '2026-01-01', room_categories: [room(1)] }]
    const { listings } = await searchListings({ businessType: 'hostel' })

    expect(tables).not.toContain('room_occupancy_v')
    expect(listings[0].beds).toBeUndefined()
  })
})

describe('cleanSearchText', () => {
  it('keeps letters, digits, spaces and name punctuation', () => {
    expect(cleanSearchText("St. Mary's Hostel - Block 2 & 3")).toBe("St. Mary's Hostel - Block 2 & 3")
    expect(cleanSearchText('Ayeduase')).toBe('Ayeduase')
  })

  it('turns filter syntax and wildcards into spaces', () => {
    expect(cleanSearchText('a,b(c)"d*e%f\\g')).toBe('a b c d e f g')
  })

  it('caps the length', () => {
    expect(cleanSearchText('x'.repeat(200))).toHaveLength(80)
  })
})

describe('searchListings price range', () => {
  it('keeps listings whose starting price is inside the range, before paging', async () => {
    nextRows = [1, 2, 3, 4].map((n) => ({
      ...baseTenant, id: `t${n}`, slug: `p${n}`, name: `P${n}`, business_type: 'hostel', created_at: '2026-01-01',
      room_categories: [room(n * 100000)],
    }))
    const { listings, total } = await searchListings({ businessType: 'hostel', minRate: 200000, maxRate: 300000, limit: 1 })
    expect(total).toBe(2)
    expect(listings.map((l) => l.slug)).toEqual(['p2'])
  })
})
