import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { ExternalLink } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'
import { createAdminClient } from '@/lib/supabase/admin'
import { WebsiteCmsForm } from '@/components/settings/website-cms-form'
import { getServerBusinessType } from '@/lib/auth/tenant'
import { SITE_DOMAIN } from '@/lib/brand'

export const metadata: Metadata = { title: 'Website content' }

export default async function WebsiteCmsPage() {
  const headersList = await headers()
  const tenantId    = headersList.get('x-tenant-id')
  const tenantSlug  = headersList.get('x-tenant-slug') ?? ''
  const isHotel     = (await getServerBusinessType()) === 'hotel'

  if (!tenantId) return null

  const supabase = createAdminClient()
  const { data } = await supabase
    .from('tenants')
    .select('website_content, slug')
    .eq('id', tenantId)
    .single()

  const content = ((data as any)?.website_content ?? {}) as {
    hero_heading?:    string | null
    hero_subheading?: string | null
    about_text?:      string | null
    amenities?:       string[]
    gallery_urls?:    string[]
    faqs?:            { q: string; a: string }[]
  }

  const publicUrl = `${tenantSlug}.${SITE_DOMAIN}/book`

  return (
    <>
      <PageHeader
        title="Website content"
        description="The words and photos on your public booking page."
        actions={
          <Button asChild variant="secondary" leadingIcon={<ExternalLink />}>
            <a href={`https://${publicUrl}`} target="_blank" rel="noopener noreferrer">Preview page</a>
          </Button>
        }
      />
      <div className="flex flex-col gap-6">
        <Alert tone="info">Changes save straight away and show on your booking page within 5 minutes.</Alert>
        <WebsiteCmsForm initial={content} isHotel={isHotel} />
      </div>
    </>
  )
}
