import * as React from 'react'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/format'

/**
 * The one chat bubble, sender label and day divider, shared by every
 * conversation: staff and resident message threads (components/messages)
 * and the repair-request conversation in the resident portal.
 *
 *   <DayDivider label={dayLabel(m.created_at)} />
 *   <SenderLabel>Property team</SenderLabel>
 *   <ChatBubble mine={false}>…</ChatBubble>
 *
 * Mine: brand fill (the property colour in the resident portal). Theirs:
 * white with a hairline. 15/22 px text. Runs of messages from one sender
 * tighten the corners on the joined side.
 */
export function bubbleClass({
  mine,
  startsRun = true,
  endsRun = true,
}: {
  mine: boolean
  startsRun?: boolean
  endsRun?: boolean
}) {
  return cn(
    'rounded-2xl px-3.5 py-2.5 text-[15px] leading-[22px]',
    mine ? 'bg-brand text-brand-fg' : 'border border-border bg-surface text-text-primary',
    mine && !startsRun && 'rounded-tr-md',
    mine && !endsRun && 'rounded-br-md',
    !mine && !startsRun && 'rounded-tl-md',
    !mine && !endsRun && 'rounded-bl-md',
  )
}

export function ChatBubble({
  mine,
  startsRun,
  endsRun,
  className,
  children,
}: {
  mine: boolean
  startsRun?: boolean
  endsRun?: boolean
  className?: string
  children: React.ReactNode
}) {
  return <div className={cn(bubbleClass({ mine, startsRun, endsRun }), className)}>{children}</div>
}

export function SenderLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn('mb-1 ml-1 text-xs font-medium text-text-secondary', className)}>{children}</p>
}

/** "Today", "Yesterday", else "Wed 16 Dec 2026" (sentence case, 12 px). */
export function dayLabel(iso: string, now = new Date()): string {
  const today = new Date(now); today.setHours(0, 0, 0, 0)
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1)
  const d = new Date(iso); d.setHours(0, 0, 0, 0)
  if (d.getTime() === today.getTime()) return 'Today'
  if (d.getTime() === yesterday.getTime()) return 'Yesterday'
  return formatDate(iso, 'weekday')
}

export function DayDivider({ label, as: Tag = 'div', className }: { label: string; as?: 'div' | 'li'; className?: string }) {
  return (
    <Tag className={cn('my-4 flex items-center gap-3', className)} role="separator" aria-label={label}>
      <span className="h-px flex-1 bg-border" aria-hidden="true" />
      <span className="text-xs font-medium text-text-tertiary">{label}</span>
      <span className="h-px flex-1 bg-border" aria-hidden="true" />
    </Tag>
  )
}
