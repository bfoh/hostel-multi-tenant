import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { NoticesClient } from '@/components/communications/notices-client'

export const metadata: Metadata = { title: 'Notice board' }

export default async function NoticesPage() {
  const supabase = await createTenantAdminClientFromHeaders()
  const notices: any[] = []
  const pageSize = 1000
  for (let from = 0; ; from += pageSize) {
    const { data } = await supabase
      .from('notices')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('published_at', { ascending: false })
      .range(from, from + pageSize - 1)
    notices.push(...(data ?? []))
    if ((data ?? []).length < pageSize) break
  }

  return <NoticesClient initialNotices={notices as any} />
}
