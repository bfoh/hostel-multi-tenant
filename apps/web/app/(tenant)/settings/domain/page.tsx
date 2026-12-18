import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page-header'
import { createAdminClient } from '@/lib/supabase/admin'
import { getServerTenantId, getServerBusinessType } from '@/lib/auth/tenant'
import { DomainForm } from '@/components/settings/domain-form'
import { bareRootDomain, tenantHost } from '@/lib/tenant/host-classification'

export const metadata: Metadata = { title: 'Custom domain' }

export default async function DomainSettingsPage() {
  const tenantId = await getServerTenantId()
  const businessType = await getServerBusinessType()
  const isHotel = businessType === 'hotel'

  const supabase = createAdminClient()
  const { data: tenant } = await supabase
    .from('tenants')
    .select('slug, custom_domain')
    .eq('id', tenantId ?? '')
    .single()

  return (
    <>
      <PageHeader
        title="Custom domain"
        description="Let guests reach your booking page at your own web address. Optional: guests can always book you on Beddilo."
      />
      <DomainForm
        defaultHost={tenantHost(tenant?.slug ?? '', businessType, bareRootDomain(process.env.NEXT_PUBLIC_APP_DOMAIN))}
        initialDomain={tenant?.custom_domain ?? null}
        isHotel={isHotel}
      />
    </>
  )
}
