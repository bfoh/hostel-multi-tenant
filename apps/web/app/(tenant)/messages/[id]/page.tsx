import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { headers } from 'next/headers'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { listInbox } from '@/lib/messages/server'
import { resolvePeerDisplayNames, type PeerMap } from '@/lib/messages/peers'
import { ThreadView } from '@/components/messages/thread-view'
import { ConversationMenu } from '@/components/messages/conversation-menu'
import { InboxList, ConversationAvatar } from '@/components/messages/inbox-list'
import { NewMessageButton } from '@/components/messages/new-message-button'
import { MessagesSplit } from '@/components/messages/messages-split'
import { withPeerFallbacks } from '@/components/messages/peer-fallback'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = { title: 'Conversation' }
export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function ThreadPage({ params }: PageProps) {
  const { id } = await params

  const h = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) redirect('/login')

  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) redirect('/login')

  const admin = await createTenantAdminClientFromHeaders() as any

  const { data: conv } = await admin
    .from('conversations')
    .select('id, tenant_id, type, title, created_by, broadcast_filter')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!conv) notFound()

  // Participation check
  const { data: me } = await admin
    .from('conversation_participants')
    .select('id, role, last_read_at, muted_until, archived_at, pinned_at')
    .eq('conversation_id', id)
    .eq('user_id', user.id)
    .maybeSingle()
  if (!me) notFound()

  // All participants + display names
  const { data: parts } = await admin
    .from('conversation_participants')
    .select('user_id, role, participant_kind')
    .eq('conversation_id', id)

  const partRows = (parts ?? []) as any[]

  // The inbox shown beside the thread on wide screens (same data as /messages)
  const inbox = await listInbox({ tenantId, userId: user.id })
  const inboxPeerIds = inbox.map(i => [i.peer_user_id, i.last_message_sender_id]).flat().filter((x): x is string => !!x)

  const resolved = await resolvePeerDisplayNames(
    tenantId,
    [...partRows.map(p => p.user_id), ...inboxPeerIds],
  )
  // Anyone we can't name falls back to their role in the conversation
  const peerNames: PeerMap = withPeerFallbacks(resolved, partRows)

  // Initial page of messages (most recent 50, ascending)
  const { data: msgs } = await admin
    .from('messages')
    .select(`
      id, conversation_id, sender_id, kind, body, reply_to_id, attachments, metadata,
      edited_at, deleted_at, created_at,
      reactions:message_reactions(id, emoji, user_id)
    `)
    .eq('conversation_id', id)
    .order('created_at', { ascending: false })
    .limit(50)

  const initialMessages = ((msgs ?? []) as any[]).reverse()

  // For direct DMs, header shows the peer name
  const peerUserId = conv.type === 'direct'
    ? partRows.find(p => p.user_id !== user.id)?.user_id ?? null
    : null

  const headerTitle = conv.title
    ?? (conv.type === 'broadcast' ? 'Announcements'
        : peerUserId ? peerNames[peerUserId]?.display ?? 'Guest'
        : 'Conversation')
  const headerSub = conv.type === 'direct' && peerUserId
    ? peerNames[peerUserId]?.subtitle ?? null
    : conv.type === 'broadcast' ? 'Hostel-wide announcements'
    : conv.type === 'group' ? groupSubtitle(partRows, peerNames, user.id)
    : null

  // Whether the current user is allowed to post (broadcast = staff only) —
  // a super-admin impersonation session has no real tenant_members row for
  // its own user_id, so trust the x-tenant-role header there instead
  // (middleware only sets it after verifying platform_admins membership).
  let canPost = true
  if (conv.type === 'broadcast') {
    if (h.get('x-admin-impersonating') === 'true') {
      const role = h.get('x-tenant-role')
      canPost = !!role && ['owner','manager','receptionist','accountant'].includes(role)
    } else {
      const { data: staff } = await admin
        .from('tenant_members')
        .select('role')
        .eq('tenant_id', tenantId)
        .eq('user_id', user.id)
        .eq('is_active', true)
        .maybeSingle()
      canPost = !!staff && ['owner','manager','receptionist','accountant'].includes(staff.role)
    }
  }

  const headerAvatarSrc = peerUserId ? peerNames[peerUserId]?.avatar_url ?? null : null

  return (
    <MessagesSplit
      newMessage={<NewMessageButton basePath="/messages" />}
      list={
        <InboxList
          currentUserId={user.id}
          initial={inbox}
          peerNames={peerNames}
          activeId={id}
          className="lg:h-full"
        />
      }
      thread={
        <>
          <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border bg-surface px-2 sm:px-4">
            <Button asChild variant="ghost" size="sm" aria-label="Back to messages" className="-ml-1 w-11 px-0 lg:hidden">
              <Link href="/messages"><ChevronLeft className="size-5" /></Link>
            </Button>
            <ConversationAvatar type={conv.type} name={headerTitle} src={headerAvatarSrc} />
            <div className="ml-1 min-w-0 flex-1">
              <h2 className="truncate text-[15px] font-semibold leading-5 text-text-primary">{headerTitle}</h2>
              {headerSub && <p className="truncate text-[13px] leading-[18px] text-text-tertiary">{headerSub}</p>}
            </div>
            <ConversationMenu
              conversationId={id}
              state={{
                muted_until: (me as any).muted_until ?? null,
                archived_at: (me as any).archived_at ?? null,
                pinned_at:   (me as any).pinned_at ?? null,
              }}
            />
          </header>

          <ThreadView
            conversationId={id}
            conversationType={conv.type}
            currentUserId={user.id}
            canPost={canPost}
            initialMessages={initialMessages}
            peerNames={peerNames}
          />
        </>
      }
    />
  )
}

function groupSubtitle(parts: any[], peers: PeerMap, me: string): string {
  const others = parts.filter(p => p.user_id !== me).map(p => peers[p.user_id]?.display).filter(Boolean) as string[]
  const shown = others.slice(0, 3).join(', ')
  const rest = others.length - 3
  return `${parts.length} members · You, ${shown}${rest > 0 ? ` and ${rest} more` : ''}`
}
