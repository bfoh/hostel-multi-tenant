import Link from 'next/link'
import { headers } from 'next/headers'
import { getSetupChecklist, getListingPhotoStatus } from '@/lib/data/dashboard'
import { getServerBusinessType } from '@/lib/auth/tenant'
import { ListingPhotosPrompt } from '@/components/dashboard/listing-photos-prompt'
import { Check } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'

export async function SetupChecklist() {
  // Owners and managers can upload listing photos (Settings → Public
  // listing); other roles never see the photo step.
  const role = (await headers()).get('x-tenant-role')
  const canEditPhotos = role === 'owner' || role === 'manager'
  const [status, businessType, photos] = await Promise.all([
    getSetupChecklist(),
    getServerBusinessType(),
    canEditPhotos ? getListingPhotoStatus() : Promise.resolve(null),
  ])
  const nounSingular = businessType === 'hotel' ? 'hotel' : 'hostel'

  const steps = [
    {
      key: 'hasCategory',
      done: status.hasCategory,
      label: 'Create a room category',
      description: 'Define room types and their rates (e.g. Single, Double, Suite).',
      href: '/rooms/categories/new',
      cta: 'Add category',
    },
    {
      key: 'hasRoom',
      done: status.hasRoom,
      label: 'Add your first room',
      description: 'Register a room number and assign it to a category.',
      href: '/rooms/new',
      cta: 'Add room',
    },
    {
      key: 'hasOccupant',
      done: status.hasOccupant,
      label: 'Register an occupant',
      description: 'Add a resident, student, or guest to your records.',
      href: '/occupants/new',
      cta: 'Add occupant',
    },
    {
      key: 'hasBooking',
      done: status.hasBooking,
      label: 'Create your first booking',
      description: 'Assign an occupant to a room and record the payment.',
      href: '/bookings/new',
      cta: 'Create booking',
    },
  ]

  // Photos only matter once the property is on the marketplace with at
  // least one room type (otherwise there is no card for guests to see).
  const photoStep = photos?.listed && photos.listing
    ? {
        key: 'hasPhotos',
        done: photos.progress.complete,
        label: `Add photos of your ${nounSingular}`,
        description: photos.progress.nextStep || 'Guests trust listings they can see.',
        href: '/settings/listing',
        cta: 'Add photos',
      }
    : null

  // Setup done except the photos: show the fuller photo prompt (with the
  // guest's view of the listing) in the checklist's place.
  if (photoStep && !photoStep.done && steps.every((s) => s.done)) {
    return <ListingPhotosPrompt progress={photos!.progress} listing={photos!.listing!} />
  }
  if (photoStep) steps.push(photoStep)

  const completedCount = steps.filter((s) => s.done).length

  // Hide once everything is done
  if (completedCount === steps.length) return null

  return (
    <Card>
      <CardHeader actions={<span className="num text-[13px] font-medium text-text-secondary">{completedCount} of {steps.length} done</span>}>
        <CardTitle as="h2">Set up your {nounSingular}</CardTitle>
        <CardDescription>A few steps and you can take your first booking.</CardDescription>
      </CardHeader>
      <div className="px-4 pt-3 sm:px-5">
        <Progress value={completedCount} max={steps.length} size="sm" />
      </div>
      <ol className="mt-2 divide-y divide-border-muted">
        {steps.map((step, idx) => (
          <li key={step.key} className="flex items-center gap-3 px-4 py-3 sm:px-5">
            <span
              className={cn(
                'num flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                step.done ? 'bg-brand text-brand-fg' : 'border border-border-strong text-text-secondary',
              )}
              aria-hidden="true"
            >
              {step.done ? <Check className="size-3.5" strokeWidth={3} /> : idx + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn('text-sm font-medium', step.done ? 'text-text-tertiary line-through' : 'text-text-primary')}>
                {step.label}
                <span className="sr-only">{step.done ? ' (done)' : ' (to do)'}</span>
              </p>
              {!step.done && <p className="mt-0.5 text-[13px] leading-[18px] text-text-secondary">{step.description}</p>}
            </div>
            {!step.done && (
              <Button asChild size="sm" variant={steps.findIndex((s) => !s.done) === idx ? 'primary' : 'secondary'} className="max-md:h-11 shrink-0">
                <Link href={step.href}>{step.cta}</Link>
              </Button>
            )}
          </li>
        ))}
      </ol>
    </Card>
  )
}
