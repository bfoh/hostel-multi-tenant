import Link from 'next/link'
import type { DirectoryListing } from '@/lib/directory'
import { bedAvailability, displayName, listingInitials, listingLocation, stayTypeLabel } from '@/lib/listing-display'
import { ListingPhoto } from '@/components/public/listing-photo'
import { Price } from '@/components/public/price'

/**
 * Listing card, the same everywhere a property is listed (homepage and
 * /browse): a framed card with the cover first, then name, kind of stay,
 * town and the starting price with its billing unit. Two across on phones
 * so four show in the first screen. Hostels with live bed counts carry
 * them on the cover.
 *
 * A property without photos gets a designed cover in a brand colour (picked
 * from its slug, so it keeps its colour): the logo's bed slot with the
 * property's initials lying in it, or the owner's logo on a white tile,
 * its room-type count and "No photos yet". Nothing invented: no ratings,
 * no deal badges.
 */

/** The four no-photo cover colourings, shared with the property page. */
export const COVERS = [
  { bg: 'bg-gradient-to-br from-bd-peach-100 to-bd-peach-300', slot: 'bg-bd-violet', initials: 'text-white', note: 'text-bd-plum/70' },
  { bg: 'bg-gradient-to-br from-bd-violet-50 to-bd-violet-100', slot: 'bg-bd-violet', initials: 'text-white', note: 'text-bd-plum/70' },
  { bg: 'bg-bd-violet', slot: 'bg-white', initials: 'text-bd-violet', note: 'text-white/80' },
  { bg: 'bg-bd-plum', slot: 'bg-bd-violet', initials: 'text-white', note: 'text-white/75' },
] as const

/** A property's cover colouring, stable from its slug, so it keeps the
 *  same colour on its card and its own page. */
export function coverFor(slug: string) {
  let h = 0
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return COVERS[h % COVERS.length]
}

export function StayCard({ listing, priority = false }: {
  listing: DirectoryListing
  /** First-screen card: its photo loads early (see ListingPhoto). */
  priority?: boolean
}) {
  const name = displayName(listing.name)
  const location = listingLocation(listing.address_city, listing.address_region)
  const kind = stayTypeLabel(listing.business_type, listing.accommodation_type)
  const availability = listing.beds
    ? bedAvailability(listing.beds.available, listing.beds.total, listing.business_type)
    : null

  return (
    <Link
      href={`/listing/${listing.slug}`}
      className="bd-focus group block h-full rounded-[22px] bg-white p-1.5 ring-1 ring-bd-ink/[0.08] transition-[box-shadow,transform] duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_20px_40px_-20px_rgba(34,20,48,0.4)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:rounded-[24px] sm:p-2"
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-[17px] bg-bd-lilac sm:aspect-[16/11] sm:rounded-[18px]">
        {listing.hero_image_url ? (
          <ListingPhoto
            src={listing.hero_image_url}
            alt={`${name}, ${location || 'property photo'}`}
            name={name}
            sizes="(min-width: 1280px) 400px, (min-width: 1024px) 33vw, 50vw"
            priority={priority}
          />
        ) : (
          <NoPhotoCover listing={listing} name={name} />
        )}
        {availability && (
          <span
            className={`absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-semibold sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[12px] ${
              availability.tone === 'full' ? 'text-bd-slate' : 'text-bd-success'
            }`}
          >
            {availability.tone !== 'full' && <span className="h-1.5 w-1.5 rounded-full bg-bd-success" aria-hidden="true" />}
            {availability.label}
          </span>
        )}
        {listing.deal_percent ? (
          <span className="absolute right-2 top-2 inline-flex items-center rounded-full bg-bd-peach-100 px-2 py-0.5 text-[11px] font-semibold text-bd-peach-700 sm:right-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[12px]">
            {listing.category_count > 1 ? 'Up to ' : ''}{listing.deal_percent}% off
          </span>
        ) : null}
      </div>

      <div className="px-1.5 pb-1.5 pt-2.5 sm:px-2.5 sm:pb-2 sm:pt-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-display text-[15px] font-bold tracking-[-0.02em] text-bd-ink sm:text-[18px]">{name}</h3>
            <p className="truncate text-[13px] text-bd-slate sm:text-[14px]">{location}</p>
          </div>
          <span className="hidden shrink-0 rounded-full bg-bd-lilac px-2.5 py-1 text-[12px] font-semibold text-bd-violet sm:inline">{kind}</span>
        </div>
        {/* On phones the kind of stay gets its own line instead of the chip */}
        <p className="truncate text-[13px] font-medium text-bd-violet sm:hidden" aria-hidden="true">{kind}</p>
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-bd-ink/[0.07] pt-2 sm:mt-3 sm:pt-3">
          <Price amount={listing.from_rate} unit={listing.from_rate_unit} from className="max-sm:text-[13px] max-sm:[&>span:nth-child(2)]:text-[15px]" />
        </div>
      </div>
    </Link>
  )
}

/** Cover for a property with no photos: the owner's logo on a white tile
 *  when there is one, otherwise the logo's bed slot (a violet pill with
 *  its peach pillow) with the property's initials lying in it; along the
 *  bottom, how many room types it has (real) and "No photos yet". */
function NoPhotoCover({ listing, name }: { listing: DirectoryListing; name: string }) {
  const c = coverFor(listing.slug)
  const types = listing.category_count
  return (
    <div role="img" aria-label={`${name}: no photos yet`} className={`absolute inset-0 grid place-items-center ${listing.logo_url ? 'bg-bd-lilac' : c.bg}`}>
      {listing.logo_url ? (
        <span className="flex h-[52%] max-h-24 items-center justify-center overflow-hidden rounded-2xl bg-white p-3 shadow-[0_1px_4px_rgba(34,20,48,0.12)]" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={listing.logo_url} alt="" loading="lazy" decoding="async" width={96} height={96} className="max-h-full max-w-full object-contain" />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className={`-mt-[6%] flex h-[36%] w-[66%] items-center gap-[5%] rounded-full py-[3%] pl-[3.5%] pr-[7%] shadow-[0_14px_30px_-14px_rgba(34,20,48,0.55)] transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none ${c.slot}`}
        >
          <span className="aspect-[5/4] h-[86%] shrink-0 rounded-full bg-bd-peach" />
          <span className={`flex-1 text-center font-display text-[clamp(18px,4.4vw,38px)] font-bold tracking-[-0.03em] ${c.initials}`}>
            {listingInitials(listing.name)}
          </span>
        </span>
      )}
      <span className={`absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2 text-[11px] font-medium sm:inset-x-3.5 sm:bottom-3 sm:text-[12px] ${listing.logo_url ? 'text-bd-slate' : c.note}`} aria-hidden="true">
        <span>{types} room type{types === 1 ? '' : 's'}</span>
        <span className="max-sm:hidden">No photos yet</span>
      </span>
    </div>
  )
}
