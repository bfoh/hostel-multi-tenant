import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { listInbox } from '@/lib/messages/server'
import { InboxList } from '@/components/messages/inbox-list'
import { NewMessageButton } from '@/components/messages/new-message-button'
import { MessagesSplit } from '@/components/messages/messages-split'
import { withPeerFallbacks } from '@/components/messages/peer-fallback'
import { resolvePeerDisplayNames } from '@/lib/messages/peers'

export const metadata: Metadata = { title: 'Messages' }
export const dynamic = 'force-dynamic'

export default async function MessagesInboxPage() {
  const h        = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) redirect('/login')

  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) redirect('/login')

  const items = await listInbox({ tenantId, userId: user.id })

  // Resolve display names for peer user ids on direct DMs
  const peerIds = items.map(i => [i.peer_user_id, i.last_message_sender_id]).flat().filter((x): x is string => !!x)
  const peerNames = withPeerFallbacks(await resolvePeerDisplayNames(tenantId, peerIds))

  return (
    <MessagesSplit
      newMessage={<NewMessageButton basePath="/messages" />}
      list={
        <InboxList
          currentUserId={user.id}
          initial={items}
          peerNames={peerNames}
          className="lg:h-full"
        />
      }
    />
  )
}
