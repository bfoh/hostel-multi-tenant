import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { BlacklistClient } from '@/components/security/blacklist-client'

export const metadata: Metadata = { title: 'Blacklist' }

export default async function BlacklistPage() {
  const supabase = await createTenantAdminClientFromHeaders()
  const entries: any[] = []
  const pageSize = 1000
  for (let from = 0; ; from += pageSize) {
    const { data } = await supabase
      .from('occupant_blacklist')
      .select('*, occupants(first_name, last_name, phone, email, photo_url)')
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1)
    entries.push(...(data ?? []))
    if ((data ?? []).length < pageSize) break
  }

  return <BlacklistClient initialEntries={entries as any} />
}
