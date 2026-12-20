import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page-header'
import { Alert } from '@/components/ui/feedback'
import { TaxSettingsForm } from '@/components/settings/tax-settings-form'
import { getServerTenantId } from '@/lib/auth/tenant'
import { createAdminClient } from '@/lib/supabase/admin'
import { taxDetailsFromTenant } from '@/lib/tax/settings'
import { getPropertyNouns } from '@/components/settings/tenant-settings'

export const metadata: Metadata = { title: 'Tax and invoices' }
export const dynamic = 'force-dynamic'

export default async function TaxSettingsPage() {
  const tenantId = await getServerTenantId()
  const { isHotel } = await getPropertyNouns()
  const { data } = tenantId
    ? await createAdminClient().from('tenants').select('*').eq('id', tenantId).maybeSingle()
    : { data: null }

  return (
    <>
      <PageHeader
        title="Tax and invoices"
        description="What your invoices show about VAT, NHIL, GETFund and the Tourism Levy. Your prices stay the same: the taxes are shown inside them."
      />
      {data ? (
        <TaxSettingsForm initial={taxDetailsFromTenant(data as Record<string, unknown>)} isHotel={isHotel} />
      ) : (
        <Alert tone="danger" title="We couldn’t load your settings">Refresh the page to try again.</Alert>
      )}
    </>
  )
}
