import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { AiConfigForm } from '@/components/settings/ai-config-form'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'AI assistant' }

export default async function AiSettingsPage() {
  const headersList = await headers()
  const tenantId    = headersList.get('x-tenant-id')

  if (!tenantId) return null

  const supabase = createAdminClient()
  const { data } = await supabase
    .from('tenants')
    .select('name, ai_config')
    .eq('id', tenantId)
    .single()

  const aiConfig = ((data as any)?.ai_config ?? {}) as Record<string, unknown>
  const hasApiKey = !!process.env.ANTHROPIC_API_KEY

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        title="AI assistant"
        description="An assistant on your booking page that answers guests' questions. Choose its name, tone, language and what it may do."
        actions={
          <Button asChild variant="secondary">
            <Link href="/ai">Try it out</Link>
          </Button>
        }
      />

      {!hasApiKey && (
        <Alert tone="warning" title="The assistant can't reply yet">
          It hasn&apos;t been connected on Beddilo&apos;s side, so guests won&apos;t get answers. Contact Beddilo support to switch it on. You can still save your settings.
        </Alert>
      )}

      <AiConfigForm initial={aiConfig as any} hostelName={(data as any)?.name ?? 'your property'} />
    </div>
  )
}
