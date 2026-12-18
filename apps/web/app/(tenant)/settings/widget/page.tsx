import type { Metadata } from 'next'
import { ExternalLink } from 'lucide-react'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { WidgetSettingsForm } from '@/components/settings/widget-settings-form'
import { ApiKeyPanel } from '@/components/settings/api-key-panel'
import { getServerBusinessType } from '@/lib/auth/tenant'
import { bareRootDomain } from '@/lib/tenant/host-classification'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { FormSection } from '@/components/ui/form-layout'
import { CopyField } from '@/components/settings/copy-field'
import { SettingsGuide } from '@/components/settings/settings-guide'

export const metadata: Metadata = { title: 'Booking widget' }

export default async function WidgetSettingsPage() {
  const headersList = await headers()
  const tenantId    = headersList.get('x-tenant-id')
  const nounSingular = (await getServerBusinessType()) === 'hotel' ? 'hotel' : 'hostel'

  const supabase = createAdminClient()
  const { data: tenantRaw } = await supabase
    .from('tenants')
    .select('slug, widget_domains, public_api_key, primary_color')
    .eq('id', tenantId ?? '')
    .single()
  const tenant = tenantRaw as any

  const slug    = tenant?.slug ?? ''
  const domains = (tenant?.widget_domains ?? []) as string[]
  const apiKey  = tenant?.public_api_key as string | null ?? null

  // Always the platform's address: the widget shows the property's booking
  // page from there, wherever the owner happens to be signed in.
  const baseUrl = `https://${bareRootDomain(process.env.NEXT_PUBLIC_APP_DOMAIN)}`
  const color   = /^#[0-9a-f]{3,8}$/i.test(tenant?.primary_color ?? '') ? tenant.primary_color as string : null
  const colorAttr = color ? `\n  data-color="${color}"` : ''
  const previewUrl = `${baseUrl}/book/${slug}?embed=1`

  const floatingSnippet = `<script
  src="${baseUrl}/widget.js"
  data-hostel="${slug}"${colorAttr}
  defer
></script>`

  const inlineSnippet = `<!-- Place this where you want the booking form to appear -->
<div id="booking-widget"></div>
<script
  src="${baseUrl}/widget.js"
  data-hostel="${slug}"
  data-mode="inline"
  data-target="#booking-widget"
  defer
></script>`

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        title="Booking widget"
        description="Let guests book on your own website. The widget shows your Beddilo booking page, so rooms, prices and payment always match Beddilo. Guests pay the way you chose under Public listing."
        actions={
          <Button asChild variant="secondary" trailingIcon={<ExternalLink />}>
            <a href={previewUrl} target="_blank" rel="noopener noreferrer">Preview booking form</a>
          </Button>
        }
      />

      <Card>
        <CardContent>
          <FormSection
            layout="split"
            title={<span className="inline-flex items-center gap-2">Floating button <Badge tone="brand">Recommended</Badge></span>}
            description="Adds a “Book a room” button to the bottom-right corner of every page. It opens the booking form in a panel, full screen on phones."
          >
            <CopyField value={floatingSnippet} multiline label="Copy code" />
            <p className="text-[13px] leading-5 text-text-secondary">
              Add <code className="font-mono text-text-secondary">data-label=&quot;…&quot;</code> to change the button text, or give any link on your site{' '}
              <code className="font-mono text-text-secondary">data-beddilo-open</code> to open the panel.
            </p>
          </FormSection>
          <FormSection
            layout="split"
            title="Inline form"
            description="Puts the booking form inside your page. It grows to fit, with no scrollbar of its own."
          >
            <CopyField value={inlineSnippet} multiline label="Copy code" />
          </FormSection>
          <FormSection
            layout="split"
            title="Allowed websites"
            description="Only these websites may show your widget. Subdomains are included. Leave empty to allow any website."
          >
            <WidgetSettingsForm tenantId={tenantId ?? ''} initialDomains={domains} />
          </FormSection>
          <FormSection
            layout="split"
            title="Public API key"
            description={`For developers who connect to your ${nounSingular}'s public API.`}
          >
            <ApiKeyPanel initialKey={apiKey} />
          </FormSection>
        </CardContent>
      </Card>

      <SettingsGuide title="Where to paste the code">
        <dl className="flex flex-col gap-3">
          <div><dt className="font-medium text-text-primary">WordPress</dt><dd>Paste it into your theme&apos;s <code className="font-mono text-[13px]">footer.php</code>, just before <code className="font-mono text-[13px]">&lt;/body&gt;</code>.</dd></div>
          <div><dt className="font-medium text-text-primary">Wix or Squarespace</dt><dd>Open Custom code in your site settings and paste it into the head or footer.</dd></div>
          <div><dt className="font-medium text-text-primary">Webflow</dt><dd>Site settings → Custom code → Footer code.</dd></div>
          <div><dt className="font-medium text-text-primary">Plain HTML</dt><dd>Paste it anywhere before <code className="font-mono text-[13px]">&lt;/body&gt;</code>.</dd></div>
        </dl>
      </SettingsGuide>
    </div>
  )
}
