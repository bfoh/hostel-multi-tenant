'use client'

import { formatTime } from '@/lib/format'
import { getStatus } from '@/lib/status'
import { cn } from '@/lib/utils'
import { AttachmentGallery } from './attachment-gallery'

interface Message {
  id: string
  author_kind: 'occupant' | 'staff' | 'system'
  body: string | null
  attachments: string[]
  created_at: string
}

const AUTHOR: Record<string, string> = { occupant: 'Resident', staff: 'Staff' }

/** "Status changed: open → in_progress" reads "Status changed from Open to In progress". */
function systemText(body: string | null): string {
  const m = body?.match(/^Status changed: (\w+) → (\w+)(.*)$/)
  if (!m) return body ?? ''
  return `Status changed from ${getStatus(m[1]).label} to ${getStatus(m[2]).label}${m[3] ?? ''}`
}

export function MessageBubble({
  msg, scope, viewerKind,
}: {
  msg: Message
  scope: 'occupant' | 'staff'
  viewerKind: 'occupant' | 'staff'
}) {
  if (msg.author_kind === 'system') {
    return (
      <div className="flex items-center gap-3 py-1 text-[13px] text-text-tertiary">
        <span className="h-px flex-1 bg-border-muted" aria-hidden="true" />
        <span className="text-center">{systemText(msg.body)} · {formatTime(msg.created_at)}</span>
        <span className="h-px flex-1 bg-border-muted" aria-hidden="true" />
      </div>
    )
  }

  const isMine = msg.author_kind === viewerKind

  return (
    <div className={cn('flex flex-col', isMine ? 'items-end' : 'items-start')}>
      <div
        className={cn(
          'max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm leading-5',
          isMine ? 'rounded-br-sm bg-brand text-brand-fg' : 'rounded-bl-sm border border-border bg-surface text-text-primary',
        )}
      >
        {msg.body && <p className="whitespace-pre-wrap break-words">{msg.body}</p>}
        <AttachmentGallery messageId={msg.id} attachments={msg.attachments} scope={scope} />
      </div>
      <span className="mt-1 text-xs text-text-tertiary">
        {AUTHOR[msg.author_kind] ?? ''} · {formatTime(msg.created_at)}
      </span>
    </div>
  )
}
