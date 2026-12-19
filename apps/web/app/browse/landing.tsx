import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import { displayPlace, townsWithListings } from '@/lib/listing-display'
import { regionFromSlug, placeSlug, pageNumber, type BrowseParams, type StayKind } from '@/lib/browse-paths'
import { BrowseView, browseMetadata, everyListingOf } from './browse-view'

/*
 * Landing pages: one kind of stay (/hostels, /hotels, /apartments, /stays),
 * alone or in one town (/hostels/winneba) or region (/hotels/ashanti-region).
 * They render the same results as /browse, plus a summary of what the
 * listings add up to. Only the page number may follow in the query string;
 * anything else there turns the page into a visitor's own search (noindex,
 * canonical back here).
 */

type PlaceProps = { params: Promise<{ place: string }>; searchParams: Promise<Record<string, string | undefined>> }
type RootProps = { searchParams: Promise<Record<string, string | undefined>> }

/**
 * The town or region a path names. Towns are the ones that have listings of
 * any kind (so /hotels/winneba exists, empty and unindexed, while Winneba
 * has hostels). Before landing pages, /hostels/<slug> was a property's
 * address: an unknown slug that is a listed property goes to its page.
 */
const resolvePlace = cache(async (kind: StayKind, slug: string): Promise<{ city?: string; region?: string }> => {
  const lower = slug.toLowerCase()
  if (lower !== slug) permanentRedirect(`/${kindSegment(kind)}/${lower}`)

  const region = regionFromSlug(slug)
  if (region) return { region }

  const { listings } = await everyListingOf('all')
  const town = townsWithListings(listings).find((t) => placeSlug(t.town) === slug)
  if (town) return { city: town.town }

  if (kind === 'hostel' && listings.some((l) => l.slug === slug)) permanentRedirect(`/listing/${encodeURIComponent(slug)}`)
  notFound()
})

function kindSegment(kind: StayKind): string {
  return { hostel: 'hostels', hotel: 'hotels', apartment: 'apartments', all: 'stays' }[kind]
}

/** The search a landing page stands for, with whatever the query adds. */
function searchFor(kind: StayKind, query: Record<string, string | undefined>, place: { city?: string; region?: string }): BrowseParams {
  return {
    ...query,
    type: kind,
    city: place.city ? displayPlace(place.city) ?? place.city : undefined,
    region: place.region,
    page: pageNumber(query.page) > 1 ? String(pageNumber(query.page)) : undefined,
  }
}

export function landingRoot(kind: StayKind) {
  return {
    generateMetadata: async ({ searchParams }: RootProps): Promise<Metadata> =>
      browseMetadata(searchFor(kind, await searchParams, {})),
    Page: async function LandingRootPage({ searchParams }: RootProps) {
      return <BrowseView sp={searchFor(kind, await searchParams, {})} />
    },
  }
}

export function landingPlace(kind: StayKind) {
  return {
    generateMetadata: async ({ params, searchParams }: PlaceProps): Promise<Metadata> => {
      const place = await resolvePlace(kind, (await params).place)
      return browseMetadata(searchFor(kind, await searchParams, place))
    },
    Page: async function LandingPlacePage({ params, searchParams }: PlaceProps) {
      // Resolved before anything renders, so a redirect or a 404 is a real
      // HTTP status, not one made inside an already-streaming page.
      const place = await resolvePlace(kind, (await params).place)
      return <BrowseView sp={searchFor(kind, await searchParams, place)} />
    },
  }
}
