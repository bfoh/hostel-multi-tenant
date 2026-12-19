/**
 * Addresses of the marketplace's landing pages, and of searches.
 *
 * A landing page is one kind of stay, optionally in one town or one region:
 * "Student hostels in Winneba" lives at /hostels/winneba, "Hotels in
 * Ashanti" at /hotels/ashanti-region. Those are the addresses search
 * engines index and every link uses. Anything more particular (a property
 * name, free text, a price range, a sort order) is the visitor's own search
 * and stays on /browse?…, kept out of the index with its canonical pointing
 * at the landing page it narrows (lib/seo.ts).
 *
 * Pure and dependency-light: middleware (edge), server pages and client
 * components all import it.
 */
import { displayPlace } from '@/lib/listing-display'

export type StayKind = 'hostel' | 'hotel' | 'apartment' | 'all'

/** The landing-page root for each kind of stay. */
export const KIND_PATH: Record<StayKind, string> = {
  hostel: '/hostels',
  hotel: '/hotels',
  apartment: '/apartments',
  all: '/stays',
}

export const GHANA_REGIONS = [
  'Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern',
  'Greater Accra', 'North East', 'Northern', 'Oti', 'Savannah',
  'Upper East', 'Upper West', 'Volta', 'Western', 'Western North',
] as const

/** The search parameters /browse understands. */
export interface BrowseParams {
  type?: string
  city?: string
  region?: string
  where?: string
  q?: string
  min?: string
  max?: string
  sort?: string
  page?: string
}

/** ?type= as a kind of stay. A missing or unknown type is student hostels,
 *  as /browse has always treated it. */
export function parseKind(type: string | undefined): StayKind {
  return type === 'all' || type === 'hotel' || type === 'apartment' ? type : 'hostel'
}

/** "Cape Coast" → "cape-coast". Empty when nothing usable is left. */
export function placeSlug(name: string): string {
  return name
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** "Greater Accra" → "greater-accra-region". The suffix keeps region and
 *  town addresses apart and reads the way people search ("hostels in
 *  Ashanti region"). */
export function regionSlug(region: string): string {
  return `${placeSlug(region)}-region`
}

export function regionFromSlug(slug: string): string | null {
  return GHANA_REGIONS.find((r) => regionSlug(r) === slug) ?? null
}

/** A region as typed ("ashanti", "Ashanti Region") → its stored name
 *  ("Ashanti"), or null when it isn't one of Ghana's sixteen. */
export function canonicalRegion(input: string | null | undefined): string | null {
  const typed = input?.trim().replace(/\s+region$/i, '').toLowerCase()
  if (!typed) return null
  return GHANA_REGIONS.find((r) => r.toLowerCase() === typed) ?? null
}

const clean = (v: string | undefined) => v?.trim() || undefined

/** Whole page number, at least 1. */
export function pageNumber(page: string | undefined): number {
  return Math.max(1, parseInt(page ?? '1', 10) || 1)
}

/**
 * What a /browse query amounts to: its landing page, and whether the query
 * is exactly that landing page (landing) or something narrower the visitor
 * searched for (a name, text, prices, a sort, or a town together with a
 * region, or a region that isn't one).
 */
export function browseLanding(sp: BrowseParams): { kind: StayKind; city: string | null; region: string | null; path: string; page: number; landing: boolean } {
  const kind = parseKind(sp.type)
  const city = displayPlace(clean(sp.city) ?? null)
  const typedRegion = clean(sp.region)
  const region = canonicalRegion(typedRegion)
  const citySlug = city ? placeSlug(city) : ''
  const page = pageNumber(sp.page)

  const searched = !!(clean(sp.where) || clean(sp.q) || clean(sp.min) || clean(sp.max) || (clean(sp.sort) && sp.sort !== 'name'))
  const odd = (city && typedRegion) || (typedRegion && !region) || (city && !citySlug)

  const place = city && citySlug ? `/${citySlug}` : !city && region ? `/${regionSlug(region)}` : ''
  return { kind, city, region, path: `${KIND_PATH[kind]}${place}`, page, landing: !searched && !odd }
}

/**
 * The link for a search: its landing page's own address when the search is
 * exactly a landing page (page 2 onward as ?page=), /browse?… otherwise.
 */
export function browseHref(sp: BrowseParams): string {
  const l = browseLanding(sp)
  if (l.landing) return l.page > 1 ? `${l.path}?page=${l.page}` : l.path

  const params = new URLSearchParams()
  if (l.kind !== 'hostel') params.set('type', l.kind)
  const ordered: Array<keyof BrowseParams> = ['city', 'region', 'where', 'q', 'min', 'max', 'sort']
  for (const key of ordered) {
    const v = clean(sp[key])
    if (v && !(key === 'sort' && v === 'name')) params.set(key, v)
  }
  if (l.page > 1) params.set('page', String(l.page))
  const qs = params.toString()
  return qs ? `/browse?${qs}` : '/browse'
}

const LANDING_KEYS = new Set(['type', 'city', 'region', 'page'])

/**
 * Where a /browse request should be sent permanently: its landing page,
 * when the query is exactly one (bare /browse is student hostels, so it
 * goes to /hostels). Null when the query is a search, or carries anything
 * else (campaign tags, say), which /browse serves as it is.
 */
export function browseRedirect(search: URLSearchParams): string | null {
  const sp: Record<string, string> = {}
  for (const [key, value] of search) {
    if (!value.trim()) continue
    if (!LANDING_KEYS.has(key)) return null
    sp[key] = value
  }
  const l = browseLanding(sp)
  return l.landing ? browseHref(sp) : null
}
