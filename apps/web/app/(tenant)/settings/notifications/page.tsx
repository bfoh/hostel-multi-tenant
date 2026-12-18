import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page-header'
import { Alert } from '@/components/ui/feedback'
import { NotificationsForm } from '@/components/settings/notifications-form'
import { PushToggle } from '@/components/settings/push-toggle'
import { getSettingsTenant, getPropertyNouns } from '@/components/settings/tenant-settings'

export const metadata: Metadata = { title: 'Notifications' }
export const dynamic = 'force-dynamic'

export default async function NotificationSettingsPage() {
  const tenant = await getSettingsTenant()
  const { nounSingular } = await getPropertyNouns()

  return (
    <>
      <PageHeader
        title="Notifications"
        description={`Choose which messaging and payment channels your ${nounSingular} uses.`}
      />
      {tenant ? (
        <div className="flex flex-col gap-6">
          <NotificationsForm tenant={tenant} />
          <PushToggle />
        </div>
      ) : (
        <Alert tone="danger" title="We couldn’t load your settings">Refresh the page to try again.</Alert>
      )}
    </>
  )
}
