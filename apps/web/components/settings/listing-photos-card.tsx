import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { FormSection } from '@/components/ui/form-layout'
import { SettingsCard } from './settings-card'

/**
 * Photo checklist on the owner's Public Listing settings. Marketplace cards
 * and the listing gallery use the property photo plus each room type's
 * uploads, so this shows what guests currently see and links straight to
 * the room-type pages where photos are added.
 */
export function ListingPhotosCard({ hasPropertyPhoto, categories }: {
  hasPropertyPhoto: boolean
  categories: { id: string; name: string; photoCount: number }[]
}) {
  const roomPhotos = categories.reduce((n, c) => n + c.photoCount, 0)
  const total = roomPhotos + (hasPropertyPhoto ? 1 : 0)

  return (
    <SettingsCard>
      <FormSection
        layout="split"
        title="Listing photos"
        description="Use your own daylight photos of the building, each room type, bathrooms and shared spaces. JPEG, PNG or WebP, up to 4 MB each and 12 per room type."
      >
        <p className="text-sm text-text-secondary">
          {total === 0
            ? 'Your listing has no photos yet, so guests see a plain placeholder.'
            : `Guests can see ${total} photo${total === 1 ? '' : 's'} on your listing.`}
          {' '}Listings with photos are shown first in the homepage&apos;s featured stays.
        </p>

        {categories.length > 0 ? (
          <ul className="divide-y divide-border-muted overflow-hidden rounded-md border border-border">
            {categories.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/rooms/categories/${c.id}/edit`}
                  className="flex min-h-11 items-center justify-between gap-3 px-3.5 py-2.5 text-sm transition-colors hover:bg-surface-raised"
                >
                  <span className="min-w-0 truncate text-text-primary">{c.name}</span>
                  <span className={c.photoCount === 0 ? 'flex shrink-0 items-center gap-1 text-[13px] font-medium text-brand-text' : 'flex shrink-0 items-center gap-1 text-[13px] text-text-secondary'}>
                    {c.photoCount === 0 ? 'Add photos' : `${c.photoCount} photo${c.photoCount === 1 ? '' : 's'}`}
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-text-secondary">
            <Link href="/rooms/categories" className="font-medium text-brand-text underline-offset-4 hover:underline">Add a room type</Link> to start uploading photos.
          </p>
        )}
      </FormSection>
    </SettingsCard>
  )
}
