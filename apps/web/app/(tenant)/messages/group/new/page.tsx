import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { PageHeader } from '@/components/ui/page-header'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { GroupCreator } from '@/components/messages/group-creator'

export const metadata: Metadata = { title: 'New group' }
export const dynamic = 'force-dynamic'

export default async function NewGroupPage() {
  const h = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) redirect('/login')

  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) redirect('/login')

  const admin = createAdminClient() as any

  // A super-admin impersonation session has no real tenant_members row for
  // its own user_id, so trust the x-tenant-role header there instead
  // (middleware only sets it after verifying platform_admins membership).
  if (h.get('x-admin-impersonating') !== 'true') {
    const { data: staff } = await admin
      .from('tenant_members')
      .select('role')
      .eq('tenant_id', tenantId)
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle()
    if (!staff) redirect('/messages')
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Messages', href: '/messages' }, { label: 'New group' }]}
        title="New group"
        description="Bring staff and residents into one conversation. Everyone in the group can post."
      />
      <GroupCreator />
    </>
  )
}
