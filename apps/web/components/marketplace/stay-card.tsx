import Image from 'next/image'
import Link from 'next/link'
import type { DirectoryListing } from '@/lib/directory'
import { Building2 } from 'lucide-react'
import { bedAvailability, displayName, displayPlace, listingLocation, stayTypeLabel } from '@/lib/listing-display'
import { PropertyTheme } from '@/components/ui/property-theme'
import { ListingPhoto } from '@/components/public/listing-photo'
import { Price } from '@/components/public/price'

/**
 * Listing card, the same everywhere a property is listed (homepage and
 * /browse): a framed card with the cover first, then name, kind of stay,
 * town and the starting price with its billing unit. Two across on phones
 * so four show in the first screen. Hostels with live bed counts carry
 * them on the cover.
 *
 * A property without photos gets NoPhotoCover (below): a tint of its own
 * colour with its name and "Photos coming soon". Nothing invented: no
 * ratings, no deal badges. One column below 380 px (see the grids).
 */

/** A file in Supabase Storage's public buckets, which next.config.ts lets
 *  the image optimiser fetch. (listing-photo.tsx has the same check, but
 *  it is a client module: a function imported from one into this server
 *  component would arrive as a client reference, not a function.) */
function isStorageUpload(src: string): boolean {
  try {
    const u = new URL(src)
    return u.protocol === 'https:' && u.hostname.endsWith('.supabase.co') && u.pathname.startsWith('/storage/v1/object/public/')
  } catch {
    return false
  }
}

/**
 * Cover for a property without photos, shared with the property page: a
 * soft tint of the property's own colour (contrast-safe, violet when it has
 * none), a building line icon or the owner's logo, the name in the display
 * face and "Photos coming soon". Calm and clearly a placeholder.
 */
export function NoPhotoCover({ name, color, logoUrl, size = 'card', className = '' }: {
  name: string
  color: string | null | undefined
  logoUrl?: string | null
  size?: 'card' | 'page'
  className?: string
}) {
  const page = size === 'page'
  return (
    <PropertyTheme color={color}>
      <div
        role="img"
        aria-label={`${name}: photos coming soon`}
        className={`flex flex-col items-center justify-center bg-prop-soft px-4 text-center ${className}`}
      >
        {logoUrl && isStorageUpload(logoUrl) ? (
          // Resized by next/image: owners upload logos at full size (one,
          // shown 48 px tall here, was a 389 KB PNG).
          <Image
            src={logoUrl}
            alt=""
            width={160}
            height={64}
            sizes={page ? '160px' : '120px'}
            className={`${page ? 'h-14 sm:h-16' : 'h-10 sm:h-12'} w-auto max-w-[50%] rounded-xl bg-white object-contain p-1.5 ring-1 ring-bd-ink/[0.06]`}
          />
        ) : logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className={`${page ? 'h-14 sm:h-16' : 'h-10 sm:h-12'} max-w-[50%] rounded-xl bg-white object-contain p-1.5 ring-1 ring-bd-ink/[0.06]`}
          />
        ) : (
          <Building2 className={`${page ? 'h-8 w-8' : 'h-6 w-6 sm:h-7 sm:w-7'} text-prop-text`} strokeWidth={1.5} aria-hidden="true" />
        )}
        {/* The card already names the property under the cover; the page shows it here */}
        {page && <span
          aria-hidden="true"
          className={`mt-2 line-clamp-2 max-w-[90%] font-display font-bold tracking-[-0.015em] text-bd-ink [overflow-wrap:anywhere] ${
            page ? 'text-[20px] sm:text-[24px]' : 'text-[14px] leading-snug sm:text-[17px]'
          }`}
        >
          {name}
        </span>}
        <span aria-hidden="true" className={`${page ? 'mt-1' : 'mt-2'} font-medium text-bd-slate ${page ? 'text-[14px]' : 'text-[12px] sm:text-[13px]'}`}>
          Photos coming soon
        </span>
      </div>
    </PropertyTheme>
  )
}

export function StayCard({ listing, priority = false }: {
  listing: DirectoryListing
  /** First-screen card: its photo loads early (see ListingPhoto). */
  priority?: boolean
}) {
  const name = displayName(listing.name)
  const location = listingLocation(listing.address_city, listing.address_region)
  // The card's meta line names the town only, so it never cuts off at 360 px.
  const town = displayPlace(listing.address_city) || location
  const kind = stayTypeLabel(listing.business_type, listing.accommodation_type)
  const availability = listing.beds
    ? bedAvailability(listing.beds.available, listing.beds.total, listing.business_type)
    : null

  return (
    <Link
      href={`/listing/${listing.slug}`}
      className="bd-focus group flex h-full flex-col rounded-[22px] bg-white p-1.5 ring-1 ring-bd-ink/[0.08] transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_20px_40px_-24px_rgba(34,20,48,0.45)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:rounded-[24px] sm:p-2"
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
          <NoPhotoCover name={name} color={listing.primary_color} logoUrl={listing.logo_url} className="absolute inset-0" />
        )}
        {availability && (
          <span
            className={`absolute left-2 top-2 inline-flex h-6 items-center gap-1.5 rounded-full bg-white px-2 text-[12px] font-semibold shadow-[0_1px_2px_rgba(34,20,48,0.12)] sm:left-3 sm:top-3 sm:h-7 sm:px-2.5 sm:text-[13px] ${
              availability.tone === 'full' ? 'text-bd-slate' : 'text-bd-success'
            }`}
          >
            {availability.tone !== 'full' && <span className="h-1.5 w-1.5 rounded-full bg-bd-success" aria-hidden="true" />}
            {availability.label}
          </span>
        )}
        {listing.deal_percent ? (
          <span className="absolute right-2 top-2 inline-flex h-6 items-center rounded-full bg-bd-peach px-2 text-[12px] font-semibold text-bd-ink sm:right-3 sm:top-3 sm:h-7 sm:px-2.5 sm:text-[13px]">
            {listing.category_count > 1 ? 'Up to ' : ''}{listing.deal_percent}% off
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col px-1.5 pb-1.5 pt-2.5 sm:px-2.5 sm:pb-2 sm:pt-3.5">
        {/* Name gets the full width (two lines at most); kind and town share the line under it */}
        <h3 className="line-clamp-2 font-display text-[15px] font-bold leading-snug tracking-[-0.015em] text-bd-ink [overflow-wrap:anywhere] sm:text-[17px]">
          {name}
        </h3>
        <p className="mt-0.5 truncate text-[13px] text-bd-slate sm:text-[14px]">
          <span className="font-medium text-bd-violet-700">{kind}</span>
          {town && <> · {town}</>}
        </p>
        <div className="mt-auto pt-2.5 sm:pt-3">
          <div className="border-t border-bd-ink/[0.07] pt-2 sm:pt-3">
            <Price amount={listing.from_rate} unit={listing.from_rate_unit} from className="max-sm:text-[13px] max-sm:[&>span:nth-child(2)]:text-[15px]" />
          </div>
        </div>
      </div>
    </Link>
  )
}
