import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { LocalGuideClient } from '@/components/settings/local-guide-client'

export const metadata: Metadata = { title: 'Local guide' }

export default async function LocalGuidePage() {
  const supabase = await createTenantAdminClientFromHeaders()
  const { data: entries } = await supabase
    .from('tenant_local_guide_entries')
    .select('*')
    .order('sort_order')
    .order('created_at')

  return <LocalGuideClient initialEntries={(entries ?? []) as any} />
}
