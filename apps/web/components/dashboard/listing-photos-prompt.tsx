import Link from 'next/link'
import { Camera, Check, ExternalLink } from 'lucide-react'
import type { DirectoryListing } from '@/lib/directory'
import type { ListingPhotoProgress } from '@/lib/listing-photos'
import { SITE_URL } from '@/lib/brand'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * Compact dashboard callout for a listed property whose photos aren't done:
 * what is missing, the next step, and a link to the live listing so the
 * owner can see exactly what guests see. Takes the setup checklist's place
 * once the other setup steps are done, and disappears when the photos are
 * complete.
 */
export function ListingPhotosPrompt({
  progress,
  listing,
}: {
  progress: ListingPhotoProgress
  listing: DirectoryListing
}) {
  const total = progress.roomTypes.length
  const roomsDone = total > 0 && progress.roomTypesWithPhotos === total
  return (
    <section
      aria-labelledby="photos-prompt-heading"
      className="flex flex-col gap-3 rounded-lg border border-brand/15 bg-brand-subtle px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4 sm:px-5"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-brand" aria-hidden="true">
        <Camera className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="photos-prompt-heading" className="text-sm font-semibold text-text-primary">
          Add photos so guests can see your place
        </h2>
        <p className="mt-0.5 text-[13px] leading-[18px] text-text-secondary">
          {progress.nextStep || 'Your listing is live, but guests see a placeholder. Listings with photos are shown first.'}
        </p>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          <Step done={progress.hasPropertyPhoto} label="Cover photo" />
          <Step done={roomsDone} label={`Room types ${progress.roomTypesWithPhotos} of ${total}`} />
        </ul>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Button asChild size="sm" className="max-md:h-11" leadingIcon={<Camera />}>
          <Link href="/settings/listing">Add photos</Link>
        </Button>
        <Button asChild size="sm" className="max-md:h-11" variant="ghost" trailingIcon={<ExternalLink />}>
          <a href={`${SITE_URL}/listing/${listing.slug}`} target="_blank" rel="noopener noreferrer">
            See your listing<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </Button>
      </div>
    </section>
  )
}

function Step({ done, label }: { done: boolean; label: string }) {
  return (
    <li className={cn('inline-flex items-center gap-1.5', done ? 'text-text-secondary' : 'text-text-primary')}>
      <span
        className={cn(
          'flex size-4 shrink-0 items-center justify-center rounded-full',
          done ? 'bg-success-solid text-success-fg' : 'border-[1.5px] border-border-strong bg-surface',
        )}
        aria-hidden="true"
      >
        {done && <Check className="size-2.5" strokeWidth={3.5} />}
      </span>
      {label}
      <span className="sr-only">{done ? ' (done)' : ' (to do)'}</span>
    </li>
  )
}
