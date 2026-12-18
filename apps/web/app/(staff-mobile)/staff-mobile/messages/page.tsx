import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { listInbox } from '@/lib/messages/server'
import { InboxList } from '@/components/messages/inbox-list'
import { NewMessageButton } from '@/components/messages/new-message-button'
import { resolvePeerDisplayNames } from '@/lib/messages/peers'
import { MobilePageTitle } from '@/components/owner-mobile/mobile-shell'

export const metadata: Metadata = { title: 'Messages · Staff' }
export const dynamic = 'force-dynamic'

export default async function StaffMobileMessagesPage() {
  const h        = await headers()
  const tenantId = h.get('x-tenant-id')
  const nounSingular = h.get('x-tenant-business-type') === 'hotel' ? 'hotel' : 'hostel'
  if (!tenantId) redirect('/login')

  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) redirect('/login')

  const items = await listInbox({ tenantId, userId: user.id })

  const peerIds   = items.map((i) => [i.peer_user_id, i.last_message_sender_id]).flat().filter((x): x is string => !!x)
  const peerNames = await resolvePeerDisplayNames(tenantId, peerIds)

  return (
    <>
      <MobilePageTitle
        title="Messages"
        description={`Guests, colleagues and ${nounSingular} announcements`}
        action={<NewMessageButton basePath="/messages" />}
      />
      {/* In a bordered card, as on the guest Messages page, so the search,
          chips and rows share one edge inside it. */}
      <InboxList
        currentUserId={user.id}
        initial={items}
        peerNames={peerNames}
        className="overflow-hidden rounded-lg border border-border bg-surface"
      />
    </>
  )
}
