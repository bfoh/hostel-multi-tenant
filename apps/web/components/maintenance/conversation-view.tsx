'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MessageSquare } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { MessageBubble } from './message-bubble'
import { StaffMessageForm } from './staff-message-form'
import { ReopenButton } from './reopen-button'

interface Message {
  id: string
  request_id: string
  author_user_id: string | null
  author_kind: 'occupant' | 'staff' | 'system'
  body: string | null
  attachments: string[]
  created_at: string
}

export function ConversationView({
  requestId, tenantId, initialThread, initialStatus,
}: {
  requestId:     string
  tenantId:      string
  initialThread: Message[]
  initialStatus: string
}) {
  const [messages, setMessages] = useState<Message[]>(initialThread)
  const [status, setStatus]     = useState<string>(initialStatus)
  const listRef = useRef<HTMLDivElement | null>(null)
  const firstScroll = useRef(true)

  useEffect(() => {
    const sb = createClient()
    const ch = sb.channel(`maintenance-messages:${requestId}`)
      .on('postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'maintenance_messages', filter: `request_id=eq.${requestId}` },
          (p) => {
            const row = p.new as unknown as Message
            setMessages(prev => prev.find(m => m.id === row.id) ? prev : [...prev, row])
            if (row.author_kind === 'system' && typeof row.body === 'string') {
              const m = row.body.match(/^Status changed: \w+ → (\w+)/)
              if (m) setStatus(m[1])
              if (row.body === 'Reopened by staff') setStatus('open')
              if (row.body === 'Closed by resident') setStatus('completed')
            }
          })
      .subscribe()
    return () => { sb.removeChannel(ch) }
  }, [requestId, tenantId])

  // Keep the newest message in view by scrolling the message list only.
  // (scrollIntoView used to scroll the whole page and hide the header.)
  useLayoutEffect(() => {
    const el = listRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: firstScroll.current ? 'auto' : 'smooth' })
    firstScroll.current = false
  }, [messages.length])

  const isClosed = status === 'completed' || status === 'cancelled'

  return (
    <section aria-label="Conversation with the resident" className="flex max-h-[min(640px,75vh)] flex-col overflow-hidden rounded-lg lg:h-[min(640px,calc(100dvh-14rem))] border border-border bg-surface">
      <div className="flex min-h-12 items-center justify-between gap-3 border-b border-border-muted px-4 py-2">
        <h2 className="font-sans text-[15px] font-semibold text-text-primary">Conversation</h2>
        {isClosed && <ReopenButton requestId={requestId} onReopened={() => setStatus('open')} />}
      </div>
      <div ref={listRef} className="min-h-[220px] flex-1 space-y-3 overflow-y-auto bg-surface-raised p-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <MessageSquare className="h-5 w-5 text-text-tertiary" aria-hidden="true" />
            <p className="text-sm font-medium text-text-primary">No messages yet</p>
            <p className="max-w-xs text-[13px] text-text-secondary">Updates you send here reach the resident who reported it.</p>
          </div>
        ) : (
          messages.map(m => <MessageBubble key={m.id} msg={m} scope="staff" viewerKind="staff" />)
        )}
      </div>
      {isClosed ? (
        <p className="border-t border-border bg-surface px-4 py-3 text-[13px] text-text-secondary">
          This work order is closed. Reopen it to reply.
        </p>
      ) : (
        <StaffMessageForm requestId={requestId} />
      )}
    </section>
  )
}
