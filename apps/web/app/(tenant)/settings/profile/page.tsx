import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page-header'
import { Alert } from '@/components/ui/feedback'
import { ProfileForm } from '@/components/settings/profile-form'
import { getSettingsTenant, getPropertyNouns } from '@/components/settings/tenant-settings'

export const metadata: Metadata = { title: 'Profile' }
export const dynamic = 'force-dynamic'

export default async function ProfileSettingsPage() {
  const tenant = await getSettingsTenant()
  const { isHotel, nounSingular } = await getPropertyNouns()

  return (
    <>
      <PageHeader
        title="Profile"
        description={`Your ${nounSingular}’s name and contact details. They appear on invoices, receipts and your booking page.`}
      />
      {tenant ? (
        <ProfileForm tenant={tenant} isHotel={isHotel} />
      ) : (
        <Alert tone="danger" title="We couldn’t load your settings">Refresh the page to try again.</Alert>
      )}
    </>
  )
}
