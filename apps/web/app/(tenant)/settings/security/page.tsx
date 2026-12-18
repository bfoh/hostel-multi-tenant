import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { DescriptionList } from '@/components/ui/description-list'
import { StatusBadge, Badge } from '@/components/ui/badge'
import { PasswordForm } from '@/components/settings/password-form'
import { getSettingsTenant, getPropertyNouns } from '@/components/settings/tenant-settings'

export const metadata: Metadata = { title: 'Password and security' }
export const dynamic = 'force-dynamic'

export default async function SecuritySettingsPage() {
  const tenant = await getSettingsTenant()
  const { nounCapitalized } = await getPropertyNouns()

  const effectivePlan = tenant?.status === 'trial' ? 'trial' : tenant?.plan ?? 'starter'

  return (
    <>
      <PageHeader title="Password and security" description="Change the password you use to sign in." />
      <div className="flex flex-col gap-6">
        <PasswordForm />

        {tenant && (
          <Card>
            <CardHeader>
              <CardTitle as="h2">Account details</CardTitle>
              <CardDescription>Set when your account was created. Contact support to change them.</CardDescription>
            </CardHeader>
            <CardContent>
              <DescriptionList
                items={[
                  { label: `${nounCapitalized} address`, value: <span className="font-mono text-[13px]">{tenant.slug}</span> },
                  { label: 'Currency', value: tenant.currency },
                  { label: 'Time zone', value: tenant.timezone },
                  {
                    label: 'Plan',
                    value: effectivePlan === 'trial'
                      ? <StatusBadge status="trial" />
                      : <Badge>{String(effectivePlan).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())}</Badge>,
                  },
                ]}
              />
            </CardContent>
          </Card>
        )}
      </div>
    </>
  )
}
