import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { PageHeader } from '@/components/ui/page-header'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { BroadcastComposer } from '@/components/messages/broadcast-composer'

export const metadata: Metadata = { title: 'Broadcast announcement' }
export const dynamic = 'force-dynamic'

export default async function BroadcastPage() {
  const h = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) redirect('/login')

  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) redirect('/login')

  const admin = createAdminClient() as any

  // Confirm staff — a super-admin impersonation session has no real
  // tenant_members row for its own user_id, so trust the x-tenant-role
  // header there instead (middleware only sets it after verifying
  // platform_admins membership).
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

  // Block list for filter chips — distinct rooms.block values
  const { data: blocks } = await admin
    .from('rooms')
    .select('block')
    .eq('tenant_id', tenantId)
    .not('block', 'is', null)
  const distinctBlocks = Array.from(new Set(((blocks ?? []) as any[]).map(r => r.block as string))).sort()

  // Occupant counts per scope (for preview)
  const { count: totalOccupants } = await admin
    .from('occupants')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .not('user_id', 'is', null)

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Messages', href: '/messages' }, { label: 'Broadcast' }]}
        title="Broadcast an announcement"
        description="Send one message to every resident or to one block. Residents can read it but can't reply."
      />
      <BroadcastComposer
        blocks={distinctBlocks}
        totalOccupants={totalOccupants ?? 0}
      />
    </>
  )
}
