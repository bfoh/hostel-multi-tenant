import Link from 'next/link'
import type { DirectoryListing } from '@/lib/directory'
import { bedAvailability, displayName, listingInitials, listingLocation, stayTypeLabel } from '@/lib/listing-display'
import { ListingPhoto } from '@/components/public/listing-photo'
import { Price } from '@/components/public/price'

/**
 * Homepage listing card: a large 4:3 cover first, the way people scan stays
 * on Airbnb or Booking.com, then name, kind, town and the starting price
 * with its billing unit. Hostels with live bed counts carry them on the
 * cover. A property without photos gets a teal cover with its own logo (an
 * owner upload) or its initials, and says plainly that there are no photos
 * yet. Nothing here is invented: no ratings, no deal badges.
 */
export function StayCard({ listing }: { listing: DirectoryListing }) {
  const name = displayName(listing.name)
  const location = listingLocation(listing.address_city, listing.address_region)
  const kind = stayTypeLabel(listing.business_type, listing.accommodation_type)
  const availability = listing.beds
    ? bedAvailability(listing.beds.available, listing.beds.total, listing.business_type)
    : null

  return (
    <Link href={`/listing/${listing.slug}`} className="bd-focus group block rounded-2xl">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-bd-teal">
        {listing.hero_image_url ? (
          <ListingPhoto
            src={listing.hero_image_url}
            alt={`${name}, ${location || 'property photo'}`}
            name={name}
            sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          />
        ) : (
          <NoPhotoCover name={name} logoUrl={listing.logo_url} />
        )}
        {availability && (
          <span
            className={`absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold shadow-[0_1px_4px_rgba(18,36,41,0.2)] ${
              availability.tone === 'full' ? 'text-bd-slate' : 'text-bd-success'
            }`}
          >
            {availability.label}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 truncate text-[16px] font-semibold text-bd-ink group-hover:underline group-hover:underline-offset-2">
          {name}
        </h3>
        <span className="shrink-0 text-[13px] text-bd-slate">{kind}</span>
      </div>
      {location && <p className="truncate text-[14px] text-bd-slate">{location}</p>}
      <Price amount={listing.from_rate} unit={listing.from_rate_unit} from className="mt-1.5" />
    </Link>
  )
}

/** Cover for a property with no photos: its logo on a white tile when the
 *  owner uploaded one, otherwise its initials, on Beddilo teal. */
function NoPhotoCover({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  return (
    <div role="img" aria-label={`${name}: no photos yet`} className="flex h-full w-full flex-col items-center justify-center">
      {logoUrl ? (
        <span className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl bg-white p-3" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl} alt="" loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />
        </span>
      ) : (
        <span className="font-display text-[64px] font-extrabold leading-none tracking-[-0.03em] text-bd-ivory/90" aria-hidden="true">
          {listingInitials(name)}
        </span>
      )}
      <span className="absolute bottom-3 right-3.5 text-[12px] font-medium text-bd-ivory/80" aria-hidden="true">
        No photos yet
      </span>
    </div>
  )
}
