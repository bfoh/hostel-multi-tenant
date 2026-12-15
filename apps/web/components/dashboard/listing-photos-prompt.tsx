import Link from 'next/link'
import { Camera, Check, ExternalLink } from 'lucide-react'
import type { DirectoryListing } from '@/lib/directory'
import type { ListingPhotoProgress } from '@/lib/listing-photos'
import { SITE_URL } from '@/lib/brand'
import { StayCard } from '@/components/marketplace/stay-card'

/**
 * Dashboard prompt for a listed property whose photos aren't done: what to
 * add next, and the property's real marketplace card exactly as guests see
 * it today. Takes the setup checklist's place once the other setup steps
 * are done, and disappears when the photos are complete.
 *
 * The card keeps the marketplace's own (Beddilo) colours because it IS the
 * guest view; everything around it uses the owner app's theme.
 */
export function ListingPhotosPrompt({
  progress,
  listing,
}: {
  progress: ListingPhotoProgress
  listing: DirectoryListing
}) {
  const total = progress.roomTypes.length
  return (
    <section
      aria-labelledby="photos-prompt-heading"
      className="rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6"
    >
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_240px] md:items-center lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-subtle">
            <Camera className="h-5 w-5 text-brand" aria-hidden="true" />
          </div>
          <h2 id="photos-prompt-heading" className="mt-4 font-display text-lg font-bold tracking-[-0.02em] text-text-primary sm:text-xl">
            Add photos so guests can see your place
          </h2>
          <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-text-secondary">
            Your listing is live on the Beddilo marketplace, but guests see a placeholder instead of
            your rooms. Listings with photos are shown first.
          </p>

          <ul className="mt-4 space-y-2 text-sm">
            <ProgressRow done={progress.hasPropertyPhoto} label="Property photo (the cover guests see first)" />
            <ProgressRow
              done={total > 0 && progress.roomTypesWithPhotos === total}
              label={`Room types with a photo: ${progress.roomTypesWithPhotos} of ${total}`}
            />
          </ul>

          {progress.nextStep && (
            <p className="mt-4 text-sm font-medium text-text-primary">{progress.nextStep}</p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/settings/listing"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-brand-fg transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              Add photos
            </Link>
            <a
              href={`${SITE_URL}/listing/${listing.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
            >
              See your listing
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>
        </div>

        <figure className="mx-auto w-full max-w-[260px]">
          <figcaption className="mb-2 text-xs font-medium text-text-secondary">
            How guests see you now
          </figcaption>
          {/* The real marketplace card; inert here so it reads as a preview. */}
          <div className="pointer-events-none select-none" aria-hidden="true" inert>
            <StayCard listing={listing} />
          </div>
        </figure>
      </div>
    </section>
  )
}

function ProgressRow({ done, label }: { done: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2.5">
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${done ? 'bg-success text-white' : 'border-2 border-border'}`}
        aria-hidden="true"
      >
        {done && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
      <span className={done ? 'text-text-secondary' : 'text-text-primary'}>
        {label}
        <span className="sr-only">{done ? ' (done)' : ' (to do)'}</span>
      </span>
    </li>
  )
}
