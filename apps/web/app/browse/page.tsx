import type { Metadata } from 'next'
import Link from 'next/link'
import { cache } from 'react'
import { ArrowRight, MapPin, SearchX, X } from 'lucide-react'
import { searchListings, type MarketplaceVertical } from '@/lib/directory'
import { StayCard } from '@/components/marketplace/stay-card'
import { type StayFilter } from '@/components/marketplace/stay-search'
import { PageHero } from '@/components/marketplace/page-hero'
import { SearchPanel } from '@/components/marketplace/search-panel'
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
 * homepage ("Studio", December 2026): the results heading on the compact
 * slanted band, then the homepage's white search panel, still holding what
 * the visitor typed, with the kind-of-stay switch; then the count, sort and
 * town pills, and the same stay cards, with live beds free on hostels.
 * Region and price live under Filters, so results start inside the first
 * screen on a phone.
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

  const field = 'bd-input bd-focus min-h-[48px]'
  const label = 'text-[14px] font-semibold text-bd-ink'
  const heading = `${noun.title}${place ? ` in ${place}` : ''}${where ? ` matching “${where}”` : ''}`

  return (
    <div className="relative min-h-screen bg-white text-bd-ink antialiased">
      <MarketplaceNav stayLinks={false} />
      <TrackView
        event="results_view"
        eventKey={JSON.stringify([businessType, sp.q ?? '', where ?? '', sp.city ?? '', sp.region ?? '', sp.min ?? '', sp.max ?? '', page])}
        vertical={businessType === 'all' ? undefined : businessType}
        props={{ has_query: !!(sp.q?.trim() || where), town: sp.city?.trim().slice(0, 80) || undefined, results: total, page }}
      />

      <main>
        {/* ── Search + kind of stay, on the homepage's slanted band ── */}
        <PageHero
          id="results-heading"
          size="compact"
          title={heading}
          lead={<span aria-live="polite">{total} {total === 1 ? noun.one : noun.many}</span>}
        >
          <SearchPanel
            stay={businessType}
            towns={towns}
            defaultWhere={where}
            hrefFor={tabHref}
            showTowns={false}
          />
        </PageHero>

        <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pb-24 sm:pt-10">
          {/* ── Toolbar: what's searched and the towns on the left; Filters and sort on the right ── */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
            {(towns.length > 1 || sp.city || where || sp.q) ? (
              <nav aria-label="Narrow the search" className="-mx-4 min-w-0 flex-1 sm:mx-0">
                <ul className="mp-no-scrollbar flex gap-2 overflow-x-auto px-4 py-0.5 [mask-image:linear-gradient(to_right,#000_88%,transparent)] sm:flex-wrap sm:px-0 sm:[mask-image:none]">
                  {[
                    { value: where, key: 'where', what: 'search' },
                    { value: sp.q, key: 'q', what: 'property name' },
                  ].filter((f) => f.value).map((f) => (
                    <li key={f.key} className="shrink-0">
                      <Link
                        href={`/browse${buildQuery(sp, { [f.key]: undefined, page: undefined })}`}
                        className="bd-chip bd-chip-on bd-focus h-11 pl-4 pr-3"
                      >
                        “{f.value}” <X className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Remove {f.what}</span>
                      </Link>
                    </li>
                  ))}
                  {sp.city ? (
                    <li className="shrink-0">
                      <Link href={townHref(undefined)} className="bd-chip bd-chip-on bd-focus h-11 pl-4 pr-3">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                        {displayPlace(sp.city)} <X className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Remove town filter</span>
                      </Link>
                    </li>
                  ) : towns.length > 1 && towns.map((t) => (
                    <li key={t.town} className="shrink-0">
                      <Link href={townHref(t.town)} className="bd-chip bd-focus h-11 pl-3.5 pr-1.5">
                        <MapPin className="h-3.5 w-3.5 text-bd-violet" aria-hidden="true" />
                        {t.town}
                        <span className="grid h-7 min-w-[1.75rem] place-items-center rounded-full bg-white px-1.5 text-[12px] tabular-nums text-bd-violet">
                          <span className="sr-only">, </span>{t.count}<span className="sr-only"> {t.count === 1 ? noun.one : noun.many}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : <span className="hidden sm:block" />}
            {(showFilters || total > 1) && (
              <div className="flex shrink-0 items-center gap-2 max-sm:[&>label]:flex-1 max-sm:[&_select]:w-full">
                {showFilters && (
                  <FiltersDisclosure activeCount={activeFilters}>
                    <form action="/browse" method="get" className="flex min-h-0 flex-1 flex-col">
                      {sp.type && <input type="hidden" name="type" value={sp.type} />}
                      {where && <input type="hidden" name="where" value={where} />}
                      {sp.sort && <input type="hidden" name="sort" value={sp.sort} />}
                      {sp.q && <input type="hidden" name="q" value={sp.q} />}
                      {sp.city && <input type="hidden" name="city" value={sp.city} />}

                      <div className="grid min-h-0 flex-1 content-start gap-6 overflow-y-auto px-5 py-5">
                        <label className="grid gap-2">
                          <span className={label}>Region</span>
                          <select name="region" defaultValue={sp.region ?? ''} className="bd-select bd-focus cursor-pointer">
                            <option value="">All regions</option>
                            {GHANA_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                          </select>
                        </label>
                        {priceUnit && priceBounds ? (
                          <fieldset className="grid gap-2">
                            <legend className={label}>Price per {priceUnit}</legend>
                            <p className="text-[14px] text-bd-slate">
                              {priceBounds.lo === priceBounds.hi
                                ? `From GH₵${priceBounds.lo.toLocaleString('en-GH')}`
                                : `Prices here run GH₵${priceBounds.lo.toLocaleString('en-GH')} to GH₵${priceBounds.hi.toLocaleString('en-GH')}`}
                            </p>
                            <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                              <input name="min" type="number" inputMode="numeric" min={0} defaultValue={priced ? sp.min ?? '' : ''} placeholder="Min GH₵" aria-label={`Lowest price per ${priceUnit} in GH₵`} className={`${field} tabular-nums`} />
                              <span className="text-bd-slate" aria-hidden="true">–</span>
                              <input name="max" type="number" inputMode="numeric" min={0} defaultValue={priced ? sp.max ?? '' : ''} placeholder="Max GH₵" aria-label={`Highest price per ${priceUnit} in GH₵`} className={`${field} tabular-nums`} />
                            </div>
                          </fieldset>
                        ) : (
                          <p className="rounded-2xl bg-bd-lilac px-4 py-3 text-[14px] leading-relaxed text-bd-slate">
                            Price filters appear when every result is billed the same way (all nightly, or all by semester). Pick a kind of stay to use them.
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-3 border-t border-bd-ink/10 px-5 py-4">
                        {activeFilters > 0 && (
                          <Link href={`/browse${buildQuery({ type: sp.type, where, q: sp.q, city: sp.city, sort: sp.sort }, {})}`} className="bd-focus inline-flex min-h-[44px] items-center rounded-full px-3 text-[15px] font-semibold text-bd-ink underline decoration-bd-ink/30 underline-offset-4 hover:decoration-bd-ink">
                            Clear all
                          </Link>
                        )}
                        <button type="submit" className="bd-btn-primary bd-focus ml-auto flex-1 sm:flex-none">
                          Show results
                        </button>
                      </div>
                    </form>
                  </FiltersDisclosure>
                )}
                {total > 1 && <ListingSortSelect current={sort} />}
              </div>
            )}
          </div>

          <div className="mt-5 sm:mt-7">
            {/* ── Results ─────────────────────────────────────────── */}
            <div className="min-w-0 flex-1">
              {results.length === 0 ? (
                <div className="bd-panel flex flex-col items-center justify-center px-6 py-12 text-center sm:py-16">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-white text-bd-violet">
                    <SearchX className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 font-display text-[20px] font-bold leading-tight tracking-[-0.02em] text-bd-ink sm:text-[24px]">
                    {hasSearch ? `No ${noun.many} match this search` : `No ${noun.many} are listed yet`}
                  </h2>
                  {hasSearch && (
                    <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-bd-slate">Try a nearby town, another kind of stay or fewer filters.</p>
                  )}
                  {hasSearch ? (
                    <Link
                      href={businessType === 'hostel' ? '/browse' : `/browse?type=${businessType}`}
                      className="bd-btn-secondary bd-focus mt-6"
                    >
                      Clear search
                    </Link>
                  ) : businessType !== 'all' && (
                    <Link href="/browse?type=all" className="bd-btn-secondary bd-focus mt-6">
                      See all places to stay
                    </Link>
                  )}
                </div>
              ) : (
                <>
                  <h2 className="sr-only">Results</h2>
                  <ul className="grid grid-cols-1 gap-x-3 min-[380px]:grid-cols-2 gap-y-6 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-3 xl:grid-cols-4">
                    {results.map((l, i) => (
                      <li key={l.slug}><StayCard listing={l} priority={i < 2} /></li>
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
                      className={`bd-focus flex h-11 min-w-[44px] items-center justify-center rounded-full px-3 text-[15px] font-semibold tabular-nums transition-colors ${
                        p === page ? 'bg-bd-violet text-white' : 'bg-white text-bd-ink ring-1 ring-inset ring-bd-ink/15 hover:bg-bd-lilac'
                      }`}
                    >
                      {p}
                    </Link>
                  ))}
                </nav>
              )}

              {/* ── Owners: one quiet line, the peach pillow as its marker ── */}
              <div className="mt-12 flex flex-col items-start gap-3 rounded-[24px] p-5 ring-1 ring-bd-ink/[0.08] sm:flex-row sm:items-center sm:justify-between sm:px-7">
                <p className="flex items-center gap-2.5 text-[15px] font-semibold text-bd-ink">
                  <span className="h-2 w-4 shrink-0 rounded-full bg-bd-peach" aria-hidden="true" />
                  {businessType === 'all' ? 'Run a hostel, hotel or apartment?' : `Run ${businessType === 'apartment' ? 'an' : 'a'} ${noun.one}?`}
                </p>
                <Link href="/list-your-property" className="bd-btn-peach bd-btn-sm bd-focus min-h-[44px]">
                  List it on Beddilo <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      <MarketplaceFooter />
    </div>
  )
}
