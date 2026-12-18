'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import { Check, Lock } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatDate, formatDateTime, formatTime } from '@/lib/format'
import { getStatus } from '@/lib/status'
import { cn } from '@/lib/utils'
import { PriorityIndicator, StatusBadge } from '@/components/ui/badge'
import { AttachmentGallery } from '@/components/maintenance/attachment-gallery'
import { MaintenanceMessageForm } from './maintenance-message-form'
import { ChatBubble, DayDivider, SenderLabel, dayLabel } from '@/components/messages/chat-bubble'
import { MaintenanceCloseButton } from './maintenance-close-button'

interface Message {
  id: string
  request_id: string
  author_user_id: string | null
  author_kind: 'occupant' | 'staff' | 'system'
  body: string | null
  attachments: string[]
  created_at: string
}

interface Props {
  requestId:     string
  tenantId:      string
  initialThread: Message[]
  status:        string
  color:         string
  /** Shown in the status card above the conversation */
  summary?: { description?: string | null; createdAt?: string | null; priority?: string | null }
}

/** Progress derived only from status, in the same words as the status
 *  badge: Reported → In progress (or On hold) → Completed. The request has
 *  no "waiting for a part" status, so nothing more specific is claimed. */
function progressOf(status: string): { step: number; middle: string } {
  switch (status) {
    case 'in_progress': return { step: 1, middle: 'In progress' }
    case 'on_hold':     return { step: 1, middle: 'On hold' }
    case 'completed':
    case 'resolved':    return { step: 2, middle: 'In progress' }
    default:            return { step: 0, middle: 'In progress' }
  }
}

/** System lines arrive as "Status changed: open → in_progress"; say it in words. */
function humanise(body: string | null) {
  if (!body) return ''
  return body.replace(/^Status changed: (\w+) → (\w+)/, (_m, a: string, b: string) =>
    `Status changed from ${getStatus(a).label.toLowerCase()} to ${getStatus(b).label.toLowerCase()}`)
}

/** A reported time can't be in the future (seed data or clock skew). */
function clampPast(d: string): string {
  return new Date(d).getTime() > Date.now() ? new Date().toISOString() : d
}

/** A detail page shows the exact time only: "Reported 16 Dec 2026, 14:20".
 *  The relative "2d ago" belongs to the list. */
function reportedLine(createdAt: string): string {
  return `Reported ${formatDateTime(clampPast(createdAt))}`
}

export function MaintenanceThread({ requestId, tenantId, initialThread, status, color, summary }: Props) {
  const [messages, setMessages]     = useState<Message[]>(initialThread)
  const [reqStatus, setReqStatus]   = useState<string>(status)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const seen = useRef(initialThread.length)

  useEffect(() => {
    const sb = createClient()
    const channel = sb
      .channel(`maintenance-messages:${requestId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'maintenance_messages', filter: `request_id=eq.${requestId}` },
        (payload) => {
          const row = payload.new as unknown as Message
          setMessages(prev => prev.find(m => m.id === row.id) ? prev : [...prev, row])
          if (row.author_kind === 'system' && typeof row.body === 'string') {
            // Mirror status changes to local state so the close button hides immediately
            const m = row.body.match(/^Status changed: \w+ → (\w+)/)
            if (m) setReqStatus(m[1])
            if (row.body === 'Reopened by staff') setReqStatus('open')
            if (row.body === 'Closed by resident') setReqStatus('completed')
          }
        },
      )
      .subscribe()
    return () => { sb.removeChannel(channel) }
  }, [requestId, tenantId])

  // Only follow new messages. Never scroll on first load: the page opens at
  // the top so the request title and status are what you see first.
  useEffect(() => {
    if (messages.length > seen.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
    seen.current = messages.length
  }, [messages.length])

  const isClosed  = reqStatus === 'completed' || reqStatus === 'cancelled'
  const cancelled = reqStatus === 'cancelled'
  const { step, middle } = progressOf(reqStatus)
  const steps = ['Reported', middle, 'Completed']

  // The first message often repeats the description shown in the card above.
  // Hide that copy (display only; attachments keep it visible).
  const desc = summary?.description?.trim()
  const firstMine = messages.find(m => m.author_kind !== 'system')
  const shown = messages.filter(m => !(
    desc && m === firstMine && m.author_kind === 'occupant' &&
    (m.body ?? '').trim() === desc && (m.attachments?.length ?? 0) === 0
  ))

  return (
    <div className="space-y-6">
      {/* ── Status card ─────────────────────────────────────────── */}
      <section aria-label="Request status" className="rounded-lg border border-border bg-surface">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-4">
          <StatusBadge status={reqStatus} size="md" />
          {summary?.priority && <PriorityIndicator level={summary.priority} className="text-[13px]" />}
        </div>
        {summary?.createdAt && (
          <p suppressHydrationWarning className="px-4 pt-2 text-[13px] text-text-tertiary">{reportedLine(summary.createdAt)}</p>
        )}

        {cancelled ? (
          <p className="px-4 pt-3 text-sm text-text-secondary">This request was cancelled.</p>
        ) : (
          <ol className="mt-4 grid grid-cols-3 px-4" aria-label="Progress">
            {steps.map((label, i) => {
              const reached = i <= step
              const current = i === step
              return (
                <li key={i} className="relative flex flex-col items-center gap-1.5 text-center" aria-current={current ? 'step' : undefined}>
                  {i > 0 && (
                    <span
                      aria-hidden="true"
                      className={cn('absolute right-1/2 top-[11px] h-0.5 w-full', reached ? 'bg-prop' : 'bg-border')}
                    />
                  )}
                  <span
                    className={cn(
                      'relative z-[1] flex size-6 items-center justify-center rounded-full border-2',
                      reached ? 'border-prop bg-prop text-prop-ink' : 'border-border-strong bg-surface',
                      current && !isClosed && 'ring-4 ring-prop/15',
                    )}
                  >
                    {reached && (i < step || isClosed) ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : reached ? <span className="size-2 rounded-full bg-prop-ink" /> : null}
                  </span>
                  <span className={cn('text-[13px]', reached ? 'font-medium text-text-primary' : 'text-text-tertiary')}>
                    {label}
                  </span>
                </li>
              )
            })}
          </ol>
        )}

        {summary?.description && (
          <p className="mx-4 mt-4 whitespace-pre-wrap border-t border-border-muted pt-4 text-[15px] leading-6 text-text-secondary">
            {summary.description}
          </p>
        )}

        <div className="mt-4 flex flex-col items-stretch gap-3 border-t border-border-muted px-4 py-3 min-[380px]:flex-row min-[380px]:items-center min-[380px]:justify-between">
          {!isClosed && (reqStatus === 'in_progress' || reqStatus === 'open') ? (
            <>
              <p className="text-[13px] text-text-tertiary [text-wrap:pretty]">Sorted already? Let the team know.</p>
              <MaintenanceCloseButton
                requestId={requestId}
                onClosed={() => setReqStatus('completed')}
                className="self-start min-[380px]:self-auto"
              />
            </>
          ) : isClosed ? (
            <p className="flex items-center gap-2 text-[13px] text-text-tertiary">
              <Lock className="size-4" aria-hidden="true" />
              Closed. Ask reception if you need it reopened.
            </p>
          ) : (
            <p className="text-[13px] text-text-tertiary">The team has paused this request. They’ll update you here.</p>
          )}
        </div>
      </section>

      {/* ── Conversation ────────────────────────────────────────── */}
      <section aria-labelledby="thread-heading" className="space-y-3 pb-24 lg:pb-0">
        <h2 id="thread-heading" className="text-[13px] font-semibold text-text-secondary">Conversation</h2>

        {shown.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border-strong px-4 py-8 text-center text-sm text-text-tertiary">
            No messages yet. Ask a question or add a photo and the team will reply here.
          </p>
        ) : (
          <ol className="space-y-3">
            {shown.map((m, i) => {
              const prev = shown[i - 1]
              const newDay = !prev || formatDate(prev.created_at) !== formatDate(m.created_at)
              return (
                <Fragment key={m.id}>
                  {newDay && <DayDivider as="li" label={dayLabel(m.created_at)} className="my-2" />}
                  <Bubble msg={m} groupedWithPrev={!newDay && prev?.author_kind === m.author_kind} />
                </Fragment>
              )
            })}
          </ol>
        )}
        <div ref={bottomRef} className="scroll-mb-28" />
      </section>

      {/* ── Composer: pinned to the bottom (phone) / column foot (desktop) ── */}
      {isClosed ? null : <MaintenanceMessageForm requestId={requestId} color={color} />}
    </div>
  )
}

function Bubble({ msg, groupedWithPrev }: { msg: Message; groupedWithPrev: boolean }) {
  if (msg.author_kind === 'system') {
    return (
      <li className="flex justify-center">
        <span className="rounded-full bg-surface-sunken px-3 py-1 text-xs text-text-secondary">
          {humanise(msg.body)} · {formatTime(msg.created_at)}
        </span>
      </li>
    )
  }

  const mine = msg.author_kind === 'occupant'
  return (
    <li className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
      {!mine && !groupedWithPrev && <SenderLabel>Property team</SenderLabel>}
      {/* Shared with the message threads (components/messages/chat-bubble) */}
      <ChatBubble mine={mine} startsRun={!groupedWithPrev} className="max-w-[80%]">
        {msg.body && <p className="whitespace-pre-wrap break-words">{msg.body}</p>}
        <AttachmentGallery messageId={msg.id} attachments={msg.attachments} scope="occupant" />
      </ChatBubble>
      <time dateTime={msg.created_at} className="mt-1 text-xs text-text-tertiary">
        {formatTime(msg.created_at)}
      </time>
    </li>
  )
}
