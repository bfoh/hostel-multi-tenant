import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { createAdminClient } from '@/lib/supabase/admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { EnquiryWebhookClient } from '@/components/settings/enquiry-webhook-client'
import { PageHeader } from '@/components/ui/page-header'
import { bareRootDomain, platformDomainEnv } from '@/lib/tenant/host-classification'

export const metadata: Metadata = { title: 'Enquiry form webhook' }
export const dynamic = 'force-dynamic'

export default async function EnquiryWebhookPage() {
  const tenantId = await getServerTenantId()
  if (!tenantId) notFound()

  const supabase = createAdminClient()
  const { data } = await (supabase
    .from('tenants') as any)
    .select('slug, website_url, enquiry_webhook_secret')
    .eq('id', tenantId)
    .single()

  if (!data) notFound()

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL
    ?? `https://${bareRootDomain(platformDomainEnv() ?? 'gh-hostels.com')}`
  const webhookUrl = `${appUrl}/api/webhooks/enquiry/${data.slug}`

  return (
    <div>
      <PageHeader
        title="Enquiry form webhook"
        description={
          <>
            Lets form tools on your website (Readdy.ai, FormBold, Zapier or your own code) send enquiries straight into Beddilo. They appear under{' '}
            <Link href="/waiting-list?source=website" className="font-medium text-brand-text underline-offset-4 hover:underline">
              Waiting list and enquiries
            </Link>{' '}
            marked as from your website.
          </>
        }
      />

      <EnquiryWebhookClient
        webhookUrl={webhookUrl}
        secret={(data.enquiry_webhook_secret as string | null) ?? ''}
        websiteUrl={(data.website_url as string | null) ?? null}
      />
    </div>
  )
}
