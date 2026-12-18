import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { headers } from 'next/headers'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { createTenantAdminClient } from '@/lib/supabase/tenant-admin'
import { resolvePeerDisplayNames } from '@/lib/messages/peers'
import { ThreadView } from '@/components/messages/thread-view'
import { ConversationMenu } from '@/components/messages/conversation-menu'

export const metadata: Metadata = { title: 'Conversation' }
export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function OccupantThreadPage({ params }: PageProps) {
  const { id } = await params

  const h = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) redirect('/login')

  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) redirect('/login')

  const admin = createTenantAdminClient(tenantId) as any

  const { data: conv } = await admin
    .from('conversations')
    .select('id, tenant_id, type, title, created_by, broadcast_filter')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!conv) notFound()

  const { data: me } = await admin
    .from('conversation_participants')
    .select('id, role, muted_until, archived_at, pinned_at')
    .eq('conversation_id', id)
    .eq('user_id', user.id)
    .maybeSingle()
  if (!me) notFound()

  const { data: parts } = await admin
    .from('conversation_participants')
    .select('user_id, role, participant_kind')
    .eq('conversation_id', id)
  const partRows = (parts ?? []) as any[]
  const peerNames = await resolvePeerDisplayNames(tenantId, partRows.map(p => p.user_id))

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

  const peerUserId = conv.type === 'direct'
    ? partRows.find(p => p.user_id !== user.id)?.user_id ?? null
    : null

  const headerTitle = conv.title
    ?? (conv.type === 'broadcast' ? 'Announcements'
        : peerUserId ? peerNames[peerUserId]?.display ?? 'Direct message'
        : 'Conversation')
  const headerSub = conv.type === 'direct' && peerUserId
    ? peerNames[peerUserId]?.subtitle ?? null
    : conv.type === 'broadcast' ? 'Announcements for every resident'
    : conv.type === 'group' ? `${partRows.length} members`
    : null

  const peerIsStaff = !!peerUserId && peerNames[peerUserId]?.kind === 'staff'
  const subRepeats  = !!headerSub && headerSub.trim().toLowerCase() === String(headerTitle).trim().toLowerCase()
  // "Receptionist / Receptionist" says nothing: name who they are instead.
  const headerSubShown = headerSub && !subRepeats ? headerSub : peerIsStaff ? 'Property team' : null

  // Occupants cannot post to broadcast
  const canPost = conv.type !== 'broadcast'

  return (
    /* Phone: a full-screen layer (the property bar and tabs step aside), so
       the composer sits flush on the bottom edge above the safe area.
       Desktop: a bordered panel inside the 720 px reading column. */
    <div
      className="fixed inset-0 z-40 flex flex-col bg-surface pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] lg:static lg:z-auto lg:-mb-4 lg:h-[calc(100dvh-3.5rem-4rem-env(safe-area-inset-top))] lg:overflow-hidden lg:rounded-xl lg:border lg:border-border lg:p-0"
    >
      <header className="flex min-h-14 shrink-0 items-center gap-1 border-b border-border bg-surface px-1 py-1.5 sm:px-2">
        <Link
          href="/occupant-portal/messages"
          aria-label="Back to messages"
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-prop-text transition-colors hover:bg-surface-sunken"
        >
          <ChevronLeft className="size-6" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-sans text-[15px] font-semibold leading-5 text-text-primary">{headerTitle}</h1>
          {headerSubShown && <p className="truncate text-[13px] leading-[18px] text-text-tertiary">{headerSubShown}</p>}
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
    </div>
  )
}
