import Link from 'next/link'
import type { DirectoryListing } from '@/lib/directory'
import { bedAvailability, displayName, listingInitials, listingLocation, stayTypeLabel, stayVertical } from '@/lib/listing-display'
import { STAY_TABS } from '@/components/marketplace/stay-search'
import { ListingPhoto } from '@/components/public/listing-photo'
import { Price } from '@/components/public/price'

/**
 * Homepage listing card: a large 4:3 cover first, the way people scan stays
 * on Airbnb or Booking.com, then name, kind, town and the starting price
 * with its billing unit. Hostels with live bed counts carry them on the
 * cover. A property without photos gets a Warm Ivory cover with its own
 * logo (an owner upload) or its initials, its kind of stay and how many
 * room types it has, and says plainly that there are no photos yet.
 * Nothing here is invented: no ratings, no deal badges.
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
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-bd-ivory">
        {listing.hero_image_url ? (
          <ListingPhoto
            src={listing.hero_image_url}
            alt={`${name}, ${location || 'property photo'}`}
            name={name}
            sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          />
        ) : (
          <NoPhotoCover listing={listing} name={name} />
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

/** Cover for a property with no photos, on Warm Ivory: its logo on a
 *  white tile when the owner uploaded one, otherwise its initials in teal;
 *  along the bottom, its kind of stay and number of room types (both real),
 *  and "No photos yet". */
function NoPhotoCover({ listing, name }: { listing: DirectoryListing; name: string }) {
  const vertical = stayVertical(listing.business_type, listing.accommodation_type)
  const KindIcon = STAY_TABS.find((t) => t.key === vertical)!.icon
  const types = listing.category_count
  return (
    <div role="img" aria-label={`${name}: no photos yet`} className="flex h-full w-full flex-col items-center justify-center">
      {listing.logo_url ? (
        <span className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl bg-white p-3 shadow-[0_1px_4px_rgba(18,36,41,0.12)]" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={listing.logo_url} alt="" loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />
        </span>
      ) : (
        <span className="font-display text-[60px] font-extrabold leading-none tracking-[-0.03em] text-bd-teal" aria-hidden="true">
          {listingInitials(listing.name)}
        </span>
      )}
      <span className="absolute inset-x-3.5 bottom-3 flex items-center justify-between gap-3 text-[12px] font-medium text-bd-slate" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <KindIcon className="h-4 w-4 text-bd-teal" strokeWidth={1.8} />
          {types} room type{types === 1 ? '' : 's'}
        </span>
        <span>No photos yet</span>
      </span>
    </div>
  )
}
