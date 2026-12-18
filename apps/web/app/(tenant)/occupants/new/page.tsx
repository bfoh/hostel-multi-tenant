import type { Metadata } from 'next'
import { OccupantForm } from '@/components/occupants/occupant-form'
import { getServerBusinessType } from '@/lib/auth/tenant'
import { PageHeader } from '@/components/ui/page-header'
import { FormPage } from '@/components/ui/form-layout'

export const metadata: Metadata = { title: 'Add occupant' }

export default async function NewOccupantPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>
}) {
  const { returnTo } = await searchParams
  const isHotel = (await getServerBusinessType()) === 'hotel'

  return (
    <FormPage>
      <PageHeader
        breadcrumbs={returnTo
          ? [{ label: 'Back to booking', href: returnTo }, { label: 'Add occupant' }]
          : [{ label: 'Occupants', href: '/occupants' }, { label: 'Add occupant' }]}
        title="Add occupant"
        description={returnTo
          ? 'Save the occupant and you’ll go straight back to finish the booking.'
          : 'Only name and phone are required. You can fill in the rest later.'}
      />
      <OccupantForm returnTo={returnTo} isHotel={isHotel} />
    </FormPage>
  )
}
