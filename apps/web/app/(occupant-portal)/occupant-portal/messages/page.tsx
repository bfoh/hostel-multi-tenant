import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { listInbox, ensureBroadcastConversation } from '@/lib/messages/server'
import { createTenantAdminClient } from '@/lib/supabase/tenant-admin'
import { resolvePeerDisplayNames } from '@/lib/messages/peers'
import { InboxList } from '@/components/messages/inbox-list'
import { NewMessageButton } from '@/components/messages/new-message-button'
import { PortalPageHeader } from '@/components/occupant-portal/page-header'

export const metadata: Metadata = { title: 'Messages' }
export const dynamic = 'force-dynamic'

export default async function OccupantInboxPage() {
  const h        = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) redirect('/login')

  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) redirect('/login')

  const admin = createTenantAdminClient(tenantId) as any

  // Ensure the occupant is a participant of the hostel-wide broadcast
  // conversation, so announcements show up in their inbox even before
  // Phase 4's auto-add trigger is in place. Idempotent.
  const bc = await ensureBroadcastConversation({ tenantId, createdBy: user.id })
  if ('conversation' in bc) {
    await admin.from('conversation_participants').upsert(
      {
        conversation_id:  bc.conversation.id,
        tenant_id:        tenantId,
        user_id:          user.id,
        participant_kind: 'occupant',
      },
      { onConflict: 'conversation_id,user_id', ignoreDuplicates: true },
    )
  }

  const inbox = await listInbox({ tenantId, userId: user.id })
  // Display order only: pinned first, then newest message first. (The
  // query's order targets the embedded conversation, which doesn't sort
  // the parent rows, so the list arrived out of time order.)
  const t = (x: string | null) => (x ? new Date(x).getTime() : 0)
  const items = [...inbox].sort((a, b) =>
    (b.pinned_at ? 1 : 0) - (a.pinned_at ? 1 : 0) || t(b.last_message_at) - t(a.last_message_at),
  )

  const peerIds = items.map(i => i.peer_user_id).filter((x): x is string => !!x)
  const peerNames = await resolvePeerDisplayNames(tenantId, peerIds)

  return (
    <div>
      <PortalPageHeader
        title="Messages"
        description="Talk to the property team and other residents."
        actions={<NewMessageButton basePath="/occupant-portal/messages" label="New message" />}
      />

      <InboxList
        currentUserId={user.id}
        initial={items}
        peerNames={peerNames}
        className="overflow-hidden rounded-xl border border-border bg-surface"
      />
    </div>
  )
}
