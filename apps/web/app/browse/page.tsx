import type { Metadata } from 'next'
import Link from 'next/link'
import { cache } from 'react'
import { ChevronRight, SearchX, X } from 'lucide-react'
import { searchListings, type MarketplaceVertical } from '@/lib/directory'
import { StayCard } from '@/components/marketplace/stay-card'
import { StaySearch, StayTabs, type StayFilter } from '@/components/marketplace/stay-search'
import { ListingSortSelect } from '@/components/public/listing-sort-select'
import { FiltersDisclosure } from '@/components/public/filters-disclosure'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { TrackView } from '@/components/analytics/track-view'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { displayPlace, townsWithListings } from '@/lib/listing-display'
import { SITE_URL } from '@/lib/brand'
import { browseCanonical, DEFAULT_SHARE_IMAGE, INDEX, NOINDEX_FOLLOW, type BrowseParams } from '@/lib/seo'

/*
 * Search results, the second step of the booking path. Same grammar as the
 * homepage (brief: .impeccable/surfaces/app-page-tsx.md): the one "Where
 * are you going?" search, still holding what the visitor typed; the
 * kind-of-stay tabs; then the same large cards, with live beds free on
 * hostels. Name, town, region and price live under Filters, so results
 * start inside the first screen on a phone.
 */

const GHANA_REGIONS = [
  'Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern',
  'Greater Accra', 'North East', 'Northern', 'Oti', 'Savannah',
  'Upper East', 'Upper West', 'Volta', 'Western', 'Western North',
]

const PAGE_SIZE = 18


function buildQuery(sp: SearchParams, overrides: Record<string, string | undefined>) {
  const merged = { ...sp, ...overrides }
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(merged)) {
    if (v) qs.set(k, v)
  }
  const query = qs.toString()
  return query ? `?${query}` : ''
}

const NOUNS: Record<StayFilter, { one: string; many: string; title: string }> = {
  all: { one: 'place to stay', many: 'places to stay', title: 'Places to stay' },
  hostel: { one: 'hostel', many: 'hostels', title: 'Student hostels' },
  hotel: { one: 'hotel', many: 'hotels', title: 'Hotels' },
  apartment: { one: 'apartment', many: 'apartments', title: 'Apartments' },
}

type SearchParams = BrowseParams

/** What the URL asks for: kind of stay, place and search, before price. */
function readSearch(sp: SearchParams) {
  // Kind of stay from the homepage search or tabs (?type=all|hostel|hotel|
  // apartment); a bare /browse is student hostels, as older links expect.
  const businessType: MarketplaceVertical | 'all' =
    sp.type === 'all' ? 'all' : sp.type === 'hotel' ? 'hotel' : sp.type === 'apartment' ? 'apartment' : 'hostel'
  // The homepage's one "Where are you going?" box: a town or a name.
  const where = sp.where?.trim() || undefined
  return {
    businessType,
    noun: NOUNS[businessType],
    where,
    place: sp.region || displayPlace(sp.city),
    filters: { businessType, city: sp.city, region: sp.region, q: sp.q, where },
  }
}

/** Every listing a search matches, unpriced and unpaged: read once per
 *  request, by the metadata and the page alike. */
const everyMatchFor = cache((key: string) => searchListings({ ...JSON.parse(key), limit: 1000 }))

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const sp = await searchParams
  const { noun, where, place, filters } = readSearch(sp)
  const { listings } = await everyMatchFor(JSON.stringify(filters))
  const { url, indexable } = browseCanonical(sp)
  const count = listings.length
  const title = `${noun.title} in ${place ?? 'Ghana'}${where ? ` matching “${where}”` : ''}`
  const description = count > 0
    ? `${count} ${count === 1 ? noun.one : noun.many} in ${place ?? 'Ghana'}. Compare rooms and prices, then book directly with the property and pay by MoMo or card.`
    : `Search hostels, hotels and apartments across Ghana and book directly with the property.`
  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: `${title} — Beddilo` },
    description,
    alternates: { canonical: url },
    // A landing page with nothing on it yet stays out of the index until it
    // has listings; its links are still followed.
    robots: indexable && count > 0 ? INDEX : NOINDEX_FOLLOW,
    openGraph: { type: 'website', locale: 'en_GH', siteName: 'Beddilo', url, title, description, images: [DEFAULT_SHARE_IMAGE] },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_SHARE_IMAGE] },
  }
}

/** Whole cedis from a ?min= / ?max= value, or null. */
function cedis(v: string | undefined): number | null {
  if (!v?.trim()) return null
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export default async function BrowseDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const sp = await searchParams
  const page = Math.max(1, parseInt(sp.page ?? '1', 10) || 1)
  const sort = (['name', 'price_asc', 'price_desc'].includes(sp.sort ?? '') ? sp.sort : 'name') as 'name' | 'price_asc' | 'price_desc'

  const { businessType, noun, where, place, filters } = readSearch(sp)
  const min = cedis(sp.min)
  const max = cedis(sp.max)

  // Unpriced and unpaged, for the town chips and the price filter.
  const { listings: everyMatch } = await everyMatchFor(JSON.stringify(filters))

  // A price range only means something when every result is billed the
  // same way: GH₵350 a night and GH₵10,000 a semester can't share one.
  const units = new Set(everyMatch.map((l) => l.from_rate_unit))
  const priceUnit = units.size === 1 ? [...units][0] : null
  const priceBounds = priceUnit
    ? { lo: Math.min(...everyMatch.map((l) => l.from_rate)) / 100, hi: Math.max(...everyMatch.map((l) => l.from_rate)) / 100 }
    : null
  const priced = priceUnit != null && (min != null || max != null)

  const { listings: results, total } = await searchListings({
    ...filters,
    minRate: priced && min != null ? min * 100 : null,
    maxRate: priced && max != null ? max * 100 : null,
    sort, page, limit: PAGE_SIZE, withAvailability: true,
  })
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  // Filters holds region and price; the search box, town chips and the
  // pills below hold the rest.
  const activeFilters = [sp.region, priced && sp.min, priced && sp.max].filter(Boolean).length
  const hasSearch = !!(sp.q || where || sp.city || sp.region || priced)
  // With nothing listed and nothing searched, there is nothing to filter.
  const showFilters = total > 0 || hasSearch
  // Switching kind keeps where the visitor is looking, but not a property
  // name or price range that belonged to the other kind.
  const tabHref = (type: StayFilter) =>
    `/browse${buildQuery({ where, city: sp.city, region: sp.region, sort: sp.sort }, { type: type === 'hostel' ? undefined : type })}`

  // Town filters: the towns this search's results are in (only offered
  // while no town is chosen, and only when there's more than one).
  const towns = sp.city ? [] : townsWithListings(everyMatch)
  const townHref = (town: string | undefined) => `/browse${buildQuery(sp, { city: town, page: undefined })}`

  const field = 'bd-focus min-h-[44px] w-full rounded-lg border border-bd-ink/15 bg-white px-3 text-[16px] text-bd-ink placeholder:text-bd-slate lg:text-[14px]'
  const label = 'text-[13px] font-semibold text-bd-ink'

  return (
    <div className="relative min-h-screen bg-white text-bd-ink antialiased">
      <MarketplaceNav stayLinks={false} />
      <TrackView
        event="results_view"
        eventKey={JSON.stringify([businessType, sp.q ?? '', where ?? '', sp.city ?? '', sp.region ?? '', sp.min ?? '', sp.max ?? '', page])}
        vertical={businessType === 'all' ? undefined : businessType}
        props={{ has_query: !!(sp.q?.trim() || where), town: sp.city?.trim().slice(0, 80) || undefined, results: total, page }}
      />

      {/* ── Search + kind of stay ──────────────────────────────── */}
      <div className="mx-auto max-w-6xl px-5 pb-3 pt-4 sm:px-6 sm:pb-5 sm:pt-6">
        <div className="sm:mx-auto sm:max-w-2xl">
          <StaySearch stay={businessType} towns={towns.map((t) => t.town)} defaultWhere={where} />
        </div>
      </div>
      <StayTabs stay={businessType} hrefFor={tabHref} />

      <main className="mx-auto max-w-6xl px-5 pb-16 pt-5 sm:px-6 sm:pt-7">
        {/* ── Results heading — before the filters, so headings run in order ── */}
        <h1 className="font-display text-[22px] font-bold leading-tight tracking-[-0.015em] text-bd-ink sm:text-[26px]">
          {noun.title}{place ? ` in ${place}` : ''}{where ? ` matching “${where}”` : ''}
        </h1>
        <div className="mt-1 flex items-center justify-between gap-4">
          <p className="text-[14px] text-bd-slate" aria-live="polite">
            {total} {total === 1 ? noun.one : noun.many}
          </p>
          {total > 1 && <ListingSortSelect current={sort} />}
        </div>

        {(towns.length > 1 || sp.city || where || sp.q) && (
          <nav aria-label="Narrow the search" className="-mx-5 mt-4 sm:-mx-6">
            <ul className="mp-no-scrollbar flex gap-2 overflow-x-auto px-5 pb-1 sm:px-6">
              {[
                { value: where, key: 'where', what: 'search' },
                { value: sp.q, key: 'q', what: 'property name' },
              ].filter((f) => f.value).map((f) => (
                <li key={f.key} className="shrink-0">
                  <Link
                    href={`/browse${buildQuery(sp, { [f.key]: undefined, page: undefined })}`}
                    className="bd-focus inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full bg-bd-ink px-4 text-[14px] font-medium text-white"
                  >
                    “{f.value}” <X className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Remove {f.what}</span>
                  </Link>
                </li>
              ))}
              {sp.city ? (
                <li className="shrink-0">
                  <Link
                    href={townHref(undefined)}
                    className="bd-focus inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-bd-ink px-4 text-[14px] font-medium text-white"
                  >
                    {displayPlace(sp.city)} <X className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Remove town filter</span>
                  </Link>
                </li>
              ) : towns.length > 1 && towns.map((t) => (
                <li key={t.town} className="shrink-0">
                  <Link
                    href={townHref(t.town)}
                    className="bd-focus inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-bd-ink/15 bg-white px-4 text-[14px] font-medium text-bd-ink transition-colors hover:border-bd-ink/40"
                  >
                    {t.town} <span className="text-bd-slate">{t.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="mt-5 gap-10 lg:flex">
          {/* ── Filters ─────────────────────────────────────────── */}
          {showFilters && <aside className="mb-6 w-full shrink-0 lg:mb-0 lg:w-60">
            <FiltersDisclosure activeCount={activeFilters}>
              <form action="/browse" method="get" className="rounded-xl border border-bd-ink/10 bg-white p-4 lg:border-0 lg:p-0">
                <h2 className="text-[16px] font-semibold text-bd-ink">Filters</h2>
                {sp.type && <input type="hidden" name="type" value={sp.type} />}
                {where && <input type="hidden" name="where" value={where} />}
                {sp.sort && <input type="hidden" name="sort" value={sp.sort} />}
                {sp.q && <input type="hidden" name="q" value={sp.q} />}
                {sp.city && <input type="hidden" name="city" value={sp.city} />}

                <div className="mt-4 grid gap-4">
                  <label className="grid gap-1.5">
                    <span className={label}>Region</span>
                    <select name="region" defaultValue={sp.region ?? ''} className={`${field} cursor-pointer`}>
                      <option value="">All regions</option>
                      {GHANA_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </label>
                  {priceUnit && priceBounds && (
                    <fieldset className="grid gap-1.5">
                      <legend className={label}>Price per {priceUnit} (GH₵)</legend>
                      <p className="text-[12px] text-bd-slate">
                        {priceBounds.lo === priceBounds.hi
                          ? `From GH₵${priceBounds.lo.toLocaleString('en-GH')}`
                          : `Prices run GH₵${priceBounds.lo.toLocaleString('en-GH')}–GH₵${priceBounds.hi.toLocaleString('en-GH')}`}
                      </p>
                      <div className="flex items-center gap-2">
                        <input name="min" type="number" inputMode="numeric" min={0} defaultValue={priced ? sp.min ?? '' : ''} placeholder="Min" aria-label={`Lowest price per ${priceUnit} in GH₵`} className={field} />
                        <span className="text-bd-slate" aria-hidden="true">–</span>
                        <input name="max" type="number" inputMode="numeric" min={0} defaultValue={priced ? sp.max ?? '' : ''} placeholder="Max" aria-label={`Highest price per ${priceUnit} in GH₵`} className={field} />
                      </div>
                    </fieldset>
                  )}
                </div>

                <div className="mt-5 flex items-center gap-3">
                  <button type="submit" className="bd-focus min-h-[44px] flex-1 rounded-lg bg-bd-violet px-4 text-[14px] font-semibold text-white transition-colors hover:bg-bd-violet-900">
                    Show results
                  </button>
                  {activeFilters > 0 && (
                    <Link href={`/browse${buildQuery({ type: sp.type, where, q: sp.q, city: sp.city, sort: sp.sort }, {})}`} className="bd-focus rounded-md text-[14px] font-semibold text-bd-violet underline underline-offset-4">
                      Clear
                    </Link>
                  )}
                </div>
              </form>
            </FiltersDisclosure>
          </aside>}

          {/* ── Results ─────────────────────────────────────────── */}
          <div className="min-w-0 flex-1">
            {results.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-bd-mist px-6 py-14 text-center">
                <SearchX className="h-6 w-6 text-bd-slate" aria-hidden="true" />
                <h2 className="font-semibold text-bd-ink">
                  {hasSearch ? `No ${noun.many} match this search` : `No ${noun.many} are listed yet`}
                </h2>
                {hasSearch && (
                  <p className="max-w-xs text-[14px] text-bd-slate">Try a nearby town, another kind of stay or fewer filters.</p>
                )}
                {hasSearch ? (
                  <Link
                    href={businessType === 'hostel' ? '/browse' : `/browse?type=${businessType}`}
                    className="bd-focus mt-2 inline-flex min-h-[44px] items-center rounded-lg border border-bd-ink/20 bg-white px-4 text-[14px] font-semibold text-bd-ink hover:border-bd-ink/40"
                  >
                    Clear search
                  </Link>
                ) : businessType !== 'all' && (
                  <Link
                    href="/browse?type=all"
                    className="bd-focus mt-2 inline-flex min-h-[44px] items-center rounded-lg border border-bd-ink/20 bg-white px-4 text-[14px] font-semibold text-bd-ink hover:border-bd-ink/40"
                  >
                    See all places to stay
                  </Link>
                )}
              </div>
            ) : (
              <>
                <h2 className="sr-only">Results</h2>
                <ul className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
                  {results.map((l) => (
                    <li key={l.slug}><StayCard listing={l} /></li>
                  ))}
                </ul>
              </>
            )}

            {totalPages > 1 && (
              <nav aria-label="Pages" className="mt-10 flex flex-wrap items-center justify-center gap-2">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <Link
                    key={p}
                    href={`/browse${buildQuery(sp, { page: String(p) })}`}
                    aria-current={p === page ? 'page' : undefined}
                    className={`bd-focus flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg px-3 text-[14px] font-medium transition-colors ${
                      p === page ? 'bg-bd-violet text-white' : 'border border-bd-ink/15 text-bd-ink hover:border-bd-ink/40'
                    }`}
                  >
                    {p}
                  </Link>
                ))}
              </nav>
            )}

            <p className="mt-12 flex flex-wrap items-center justify-center gap-1.5 text-[14px] text-bd-slate">
              {businessType === 'all' ? 'Run a hostel, hotel or apartment?' : `Run ${businessType === 'apartment' ? 'an' : 'a'} ${noun.one}?`}
              <Link href="/list-your-property" className="bd-focus inline-flex items-center rounded font-semibold text-bd-violet hover:underline">
                List it on Beddilo <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </p>
          </div>
        </div>
      </main>

      <MarketplaceFooter />
    </div>
  )
}
