'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Loader2, CornerUpLeft, X, Paperclip, Square, Trash2, Smile, Pencil, MessageSquareDashed, MoreHorizontal } from 'lucide-react'
import { Sheet, BottomSheet } from '@/components/ui/sheet'
import { bubbleClass, DayDivider, SenderLabel, dayLabel } from '@/components/messages/chat-bubble'
import { MessageComposer } from '@/components/messages/message-composer'
import { cn } from '@/lib/utils'
import { formatDate, formatTime } from '@/lib/format'
import { Avatar } from '@/components/ui/avatar'
import { Button, IconButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { useConfirm } from '@/components/ui/confirm-dialog'
import type { PeerMap } from '@/lib/messages/peers'
import { compressImage, uploadAttachment, VoiceRecorder, type AttachmentRecord } from '@/lib/messages/upload'
import { AttachmentView } from '@/components/messages/attachment-view'

interface Reaction { id: string; emoji: string; user_id: string }
interface Message {
  id:              string
  conversation_id: string
  sender_id:       string | null
  kind:            string
  body:            string | null
  reply_to_id:     string | null
  attachments:     any[]
  edited_at:       string | null
  deleted_at:      string | null
  created_at:      string
  reactions?:      Reaction[]
}

interface Props {
  conversationId:   string
  conversationType: 'direct' | 'group' | 'broadcast'
  currentUserId:    string
  canPost:          boolean
  initialMessages:  Message[]
  peerNames:        PeerMap
}

export function ThreadView({
  conversationId,
  conversationType,
  currentUserId,
  canPost,
  initialMessages,
  peerNames,
}: Props) {
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [draft, setDraft]       = useState('')
  const [sending, setSending]   = useState(false)
  const [replyTo, setReplyTo]   = useState<Message | null>(null)
  const [error, setError]       = useState<string | null>(null)
  const [pendingAtt, setPendingAtt] = useState<AttachmentRecord[]>([])
  const [uploading, setUploading]   = useState(false)
  const [recording, setRecording]   = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const recorderRef = useRef<VoiceRecorder | null>(null)
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Auto-scroll to bottom whenever messages change
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length])

  // Mark read on mount + whenever new messages appear
  const markRead = useCallback(() => {
    fetch(`/api/messages/conversations/${conversationId}/read`, { method: 'POST' })
      .catch(() => {})
  }, [conversationId])
  useEffect(() => { markRead() }, [markRead, messages.length])

  const [typingPeers, setTypingPeers] = useState<string[]>([])

  // Realtime — messages + reactions + presence (typing) in one channel
  useEffect(() => {
    const sb = createClient()
    const ch = sb.channel(`conv:${conversationId}`, {
      config: { presence: { key: currentUserId } },
    })
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages',
          filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const m = payload.new as Message
          setMessages((cur) => (cur.some(x => x.id === m.id) ? cur : [...cur, { ...m, reactions: [] }]))
        })
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages',
          filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const m = payload.new as Message
          setMessages((cur) => cur.map(x => x.id === m.id ? { ...x, ...m } : x))
        })
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'message_reactions' },
        (payload) => {
          const row: any = payload.new ?? payload.old
          const msgId = row?.message_id
          if (!msgId) return
          setMessages((cur) => cur.map((m) => {
            if (m.id !== msgId) return m
            const reactions = (m.reactions ?? []).slice()
            if (payload.eventType === 'INSERT') {
              if (!reactions.some(r => r.id === row.id)) reactions.push(row as Reaction)
            } else if (payload.eventType === 'DELETE') {
              const idx = reactions.findIndex(r => r.user_id === row.user_id && r.emoji === row.emoji)
              if (idx >= 0) reactions.splice(idx, 1)
            }
            return { ...m, reactions }
          }))
        })
      .on('presence', { event: 'sync' }, () => {
        const state = ch.presenceState() as Record<string, { user_id?: string; typing?: boolean }[]>
        const typers: string[] = []
        for (const [, list] of Object.entries(state)) {
          for (const v of list) {
            if (v.typing && v.user_id && v.user_id !== currentUserId) typers.push(v.user_id)
          }
        }
        setTypingPeers(Array.from(new Set(typers)))
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await ch.track({ user_id: currentUserId, typing: false })
        }
      })

    return () => { sb.removeChannel(ch) }
  }, [conversationId, currentUserId])

  // Broadcast "typing" presence — debounced off after 3s of no keystrokes
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null)
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    const sb = createClient()
    channelRef.current = sb.getChannels().find((c: any) => c.topic === `realtime:conv:${conversationId}`) ?? null
  }, [conversationId, messages.length])

  function pingTyping() {
    if (!canPost) return
    // Find the active channel from supabase singleton and track typing=true
    const sb = createClient()
    const ch = sb.getChannels().find((c: any) => c.topic.endsWith(`conv:${conversationId}`))
    if (!ch) return
    ch.track({ user_id: currentUserId, typing: true })
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
    typingTimerRef.current = setTimeout(() => {
      ch.track({ user_id: currentUserId, typing: false })
    }, 3000)
  }

  async function send() {
    const body = draft.trim()
    const hasAttachments = pendingAtt.length > 0
    if ((!body && !hasAttachments) || sending) return
    setSending(true); setError(null)
    try {
      // Pick a kind matching the dominant attachment when no text
      let kind: 'text' | 'image' | 'file' | 'audio' = 'text'
      if (!body && hasAttachments) {
        const first = pendingAtt[0].mime
        kind = first.startsWith('image/') ? 'image'
             : first.startsWith('audio/') ? 'audio'
                                          : 'file'
      }

      const res = await fetch(`/api/messages/conversations/${conversationId}/messages`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          body:        body || null,
          kind,
          reply_to_id: replyTo?.id ?? null,
          attachments: pendingAtt,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Send failed')
        return
      }
      setMessages((cur) => (cur.some(x => x.id === data.id) ? cur : [...cur, data]))
      setDraft(''); setReplyTo(null); setPendingAtt([])
    } catch {
      setError('Network error')
    } finally {
      setSending(false)
    }
  }

  async function onFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    if (e.target) e.target.value = ''   // reset so picking same file again triggers change
    if (files.length === 0) return
    setUploading(true); setError(null)
    try {
      const out: AttachmentRecord[] = []
      for (const f of files) {
        if (f.type.startsWith('image/')) {
          const { blob, width, height } = await compressImage(f)
          const filename = f.name.replace(/\.[^.]+$/, '') + '.webp'
          const att = await uploadAttachment({
            conversationId, blob, filename, mime: 'image/webp',
            meta: { width, height },
          })
          out.push(att)
        } else {
          const att = await uploadAttachment({
            conversationId, blob: f, filename: f.name, mime: f.type || 'application/octet-stream',
          })
          out.push(att)
        }
      }
      setPendingAtt((cur) => [...cur, ...out])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  function removePending(path: string) {
    setPendingAtt((cur) => cur.filter(a => a.path !== path))
  }

  async function startRecord() {
    if (recording) return
    const rec = new VoiceRecorder()
    try {
      await rec.start()
    } catch {
      setError('Mic permission denied')
      return
    }
    recorderRef.current = rec
    setRecording(true)
    setRecordSeconds(0)
    recordTimerRef.current = setInterval(() => setRecordSeconds(s => s + 1), 1000)
  }

  async function stopRecord(send: boolean) {
    if (!recorderRef.current) return
    if (recordTimerRef.current) clearInterval(recordTimerRef.current)
    setRecording(false)
    const result = await (send ? recorderRef.current.stop() : recorderRef.current.cancel().then(() => null))
    recorderRef.current = null

    if (!send || !result) return
    setUploading(true); setError(null)
    try {
      const ext = result.mime.includes('webm') ? 'webm' : 'm4a'
      const att = await uploadAttachment({
        conversationId,
        blob:     result.blob,
        filename: `voice-${Date.now()}.${ext}`,
        mime:     result.mime,
        meta:     { duration_s: result.duration },
      })
      setPendingAtt((cur) => [...cur, att])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Voice upload failed')
    } finally {
      setUploading(false)
    }
  }


  function senderName(uid: string | null): string {
    if (!uid) return 'Unknown sender'
    if (uid === currentUserId) return 'You'
    return peerNames[uid]?.display ?? 'Guest'
  }

  // Group messages into date sections
  const groups = groupByDate(messages)
  const canSend = (!!draft.trim() || pendingAtt.length > 0) && !sending && !uploading

  return (
    <>
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto bg-surface-sunken/60 px-3 py-4 sm:px-5"
        role="log"
        aria-label="Messages"
      >
        {groups.length === 0 && (
          <EmptyState
            size="sm"
            icon={<MessageSquareDashed />}
            title="No messages yet"
            description={canPost ? 'Send the first message below.' : 'Announcements will show here.'}
          />
        )}
        {groups.map((g) => (
          <section key={g.label} aria-label={g.label} className="flex flex-col">
            <DayDivider label={g.label} />
            {g.messages.map((m, idx) => {
              const prev = idx > 0 ? g.messages[idx - 1] : null
              const next = idx < g.messages.length - 1 ? g.messages[idx + 1] : null
              const mine = m.sender_id === currentUserId
              const startsRun = !prev || !sameRun(prev, m)
              const endsRun = !next || !sameRun(m, next)
              const showSender = !mine && conversationType !== 'direct' && startsRun
              return (
                <Bubble
                  key={m.id}
                  message={m}
                  mine={mine}
                  showSender={showSender}
                  showAvatar={!mine && conversationType !== 'direct'}
                  startsRun={startsRun}
                  endsRun={endsRun}
                  senderLabel={senderName(m.sender_id)}
                  onReply={() => setReplyTo(m)}
                  allMessages={messages}
                  currentUserId={currentUserId}
                />
              )
            })}
          </section>
        ))}
      </div>

      {/* Typing indicator */}
      {typingPeers.length > 0 && canPost && (
        <div className="border-t border-border bg-surface px-4 py-1.5 text-xs text-text-tertiary" aria-live="polite">
          {typingPeers.map(uid => peerNames[uid]?.display ?? 'Someone').slice(0, 2).join(', ')}
          {typingPeers.length > 2 ? ` and ${typingPeers.length - 2} more` : ''} typing…
        </div>
      )}

      {/* Composer */}
      {canPost ? (
        <>
          <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,application/pdf,audio/*,video/*"
                onChange={onFilePicked}
                className="hidden"
                tabIndex={-1}
                aria-hidden="true"
              />
          <MessageComposer
            value={draft}
            onChange={(v) => { setDraft(v); pingTyping() }}
            onSubmit={send}
            canSend={canSend}
            busy={sending}
            onAttach={() => fileInputRef.current?.click()}
            attachDisabled={uploading}
            onRecord={startRecord}
            above={
              <>
          {replyTo && (
            <div className="mb-2 flex items-start justify-between gap-2 rounded-md border-l-2 border-brand bg-surface-raised py-1.5 pl-3 pr-1">
              <div className="min-w-0 py-0.5">
                <p className="text-xs font-medium text-text-secondary">Replying to {senderName(replyTo.sender_id)}</p>
                <p className="truncate text-[13px] text-text-tertiary">{replyTo.body ?? 'Attachment'}</p>
              </div>
              <IconButton label="Cancel reply" icon={<X />} size="xs" onClick={() => setReplyTo(null)} />
            </div>
          )}

          {/* Pending attachments preview */}
          {(pendingAtt.length > 0 || uploading) && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              {pendingAtt.map((a) => (
                <span key={a.path} className="flex items-center gap-1 rounded-md border border-border bg-surface-raised py-0.5 pl-2 pr-0.5 text-xs text-text-secondary">
                  <Paperclip className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="max-w-[160px] truncate">{a.filename}</span>
                  <IconButton label={`Remove ${a.filename}`} icon={<X />} size="xs" onClick={() => removePending(a.path)} />
                </span>
              ))}
              {uploading && (
                <span className="inline-flex items-center gap-1.5 text-xs text-text-tertiary">
                  <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Uploading…
                </span>
              )}
            </div>
          )}

          {error && <p role="alert" className="mb-2 text-[13px] text-danger">{error}</p>}

              </>
            }
            replaceControls={recording ? (
            <div className="flex items-center gap-2 rounded-lg border border-danger-border bg-danger-subtle px-3 py-1.5">
              <span className="size-2 animate-pulse rounded-full bg-danger motion-reduce:animate-none" aria-hidden="true" />
              <span className="num text-sm font-medium text-danger" aria-live="polite">Recording {fmtClock(recordSeconds)}</span>
              <div className="flex-1" />
              <Button variant="ghost" size="sm" className="max-md:h-11" leadingIcon={<Trash2 />} onClick={() => stopRecord(false)}>
                Discard
              </Button>
              <Button size="sm" className="max-md:h-11" leadingIcon={<Square />} onClick={() => stopRecord(true)}>
                Stop and attach
              </Button>
            </div>
            ) : undefined}
          />
        </>
      ) : (
        <div className="shrink-0 border-t border-border bg-surface px-4 py-3 text-center text-[13px] text-text-tertiary">
          Only staff can post in this announcement channel.
        </div>
      )}
    </>
  )
}

/* ── Message bubble ──────────────────────────────────────────────────────── */

const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '🙏', '🔥']

function Bubble({
  message, mine, showSender, showAvatar, startsRun, endsRun, senderLabel, onReply, allMessages, currentUserId,
}: {
  message: Message
  mine: boolean
  showSender: boolean
  showAvatar: boolean
  startsRun: boolean
  endsRun: boolean
  senderLabel: string
  onReply: () => void
  allMessages: Message[]
  currentUserId: string
}) {
  const confirm = useConfirm()
  const isDeleted = !!message.deleted_at
  const replyTarget = message.reply_to_id ? allMessages.find(m => m.id === message.reply_to_id) : null
  const [showPicker, setShowPicker] = useState(false)
  const [editing, setEditing]       = useState(false)
  const [sheetOpen, setSheetOpen]   = useState(false)
  // Long-press (touch) opens the options sheet; a move or lift cancels it.
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelPress = () => { if (pressTimer.current) { clearTimeout(pressTimer.current); pressTimer.current = null } }
  const longPress = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch') return
      cancelPress()
      pressTimer.current = setTimeout(() => setSheetOpen(true), 450)
    },
    onPointerUp: cancelPress,
    onPointerCancel: cancelPress,
    onPointerMove: cancelPress,
    onContextMenu: (e: React.MouseEvent) => {
      if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
      e.preventDefault()
      setSheetOpen(true)
    },
  }
  const optionsLabel = `Options for ${mine ? 'your' : `${senderLabel}’s`} message, ${formatTime(message.created_at)}`
  const [draft, setDraft]           = useState(message.body ?? '')
  const [busy, setBusy]             = useState(false)

  async function toggleReaction(emoji: string) {
    setShowPicker(false)
    const has = (message.reactions ?? []).some(r => r.user_id === currentUserId && r.emoji === emoji)
    try {
      if (has) {
        await fetch(`/api/messages/messages/${message.id}/react?emoji=${encodeURIComponent(emoji)}`, { method: 'DELETE' })
      } else {
        await fetch(`/api/messages/messages/${message.id}/react`, {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ emoji }),
        })
      }
    } catch { /* ignore */ }
  }

  async function saveEdit() {
    const next = draft.trim()
    if (!next || next === message.body) { setEditing(false); return }
    setBusy(true)
    try {
      await fetch(`/api/messages/messages/${message.id}`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ body: next }),
      })
    } finally {
      setBusy(false); setEditing(false)
    }
  }

  async function softDelete() {
    const ok = await confirm({
      title: 'Delete this message?',
      description: 'Everyone in the conversation will see "This message was deleted".',
      confirmLabel: 'Delete message',
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    try {
      await fetch(`/api/messages/messages/${message.id}`, { method: 'DELETE' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={cn('group flex items-end gap-2', mine ? 'justify-end' : 'justify-start', startsRun ? 'mt-3' : 'mt-0.5')}>
      {showAvatar && (
        <span className={cn('w-8 shrink-0 self-end', endsRun && 'mb-5')}>
          {endsRun && <Avatar name={senderLabel} size="md" />}
        </span>
      )}

      {/* Hover actions (left of my bubbles) */}
      {mine && !isDeleted && <BubbleActions mine open={sheetOpen} onOpenChange={setSheetOpen} optionsLabel={optionsLabel} onReact={() => setShowPicker(v => !v)} onPickEmoji={toggleReaction} onReply={onReply} onEdit={() => setEditing(true)} onDelete={softDelete} busy={busy} />}

      <div className={cn('relative flex min-w-0 max-w-[80%] flex-col sm:max-w-[68%]', mine ? 'items-end' : 'items-start')}>
        {showSender && (
          <SenderLabel>{senderLabel}</SenderLabel>
        )}
        <div className={cn(bubbleClass({ mine, startsRun, endsRun }), 'select-text [-webkit-touch-callout:none]')} {...(isDeleted ? {} : longPress)}>
          {replyTarget && !isDeleted && (
            <div className={cn(
              'mb-1.5 rounded-md border-l-2 px-2 py-1 text-[13px]',
              mine ? 'border-brand-fg/60 bg-brand-fg/10' : 'border-brand bg-surface-raised',
            )}>
              <p className={cn('truncate', mine ? 'opacity-90' : 'text-text-secondary')}>
                {replyTarget.body ?? 'Attachment'}
              </p>
            </div>
          )}
          {isDeleted ? (
            <p className={cn('italic', mine ? 'opacity-80' : 'text-text-tertiary')}>This message was deleted</p>
          ) : editing ? (
            <div className="flex min-w-[220px] flex-col gap-2">
              <Textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                aria-label="Edit message"
                autoFocus
                className="text-text-primary"
              />
              <div className="flex justify-end gap-1.5">
                <Button
                  size="xs"
                  variant="secondary"
                  onClick={() => { setEditing(false); setDraft(message.body ?? '') }}
                >
                  Cancel
                </Button>
                <Button size="xs" variant={mine ? 'secondary' : 'primary'} onClick={saveEdit} loading={busy}>
                  Save
                </Button>
              </div>
            </div>
          ) : (
            <>
              {Array.isArray(message.attachments) && message.attachments.length > 0 && (
                <div className="mb-1 flex flex-col gap-1.5">
                  {(message.attachments as any[]).map((a, i) => (
                    <AttachmentView key={a.path ?? i} attachment={a} mine={mine} />
                  ))}
                </div>
              )}
              {message.body && <p className="whitespace-pre-wrap break-words">{message.body}</p>}
            </>
          )}
        </div>

        {/* Reactions */}
        {message.reactions && message.reactions.length > 0 && (
          <div className={cn('mt-1 flex flex-wrap gap-1', mine && 'justify-end')}>
            {aggregateReactions(message.reactions, currentUserId).map(({ emoji, count, mineActive }) => (
              <button
                key={emoji}
                type="button"
                onClick={() => toggleReaction(emoji)}
                aria-pressed={mineActive}
                aria-label={`${emoji} ${count}`}
                className={cn(
                  'num inline-flex h-7 items-center gap-1 rounded-full border px-2 text-xs transition-colors duration-fast',
                  mineActive
                    ? 'border-brand bg-brand-subtle text-brand-text'
                    : 'border-border bg-surface text-text-primary hover:bg-surface-raised',
                )}
              >
                <span aria-hidden="true">{emoji}</span> {count}
              </button>
            ))}
          </div>
        )}

        {/* Emoji picker */}
        {showPicker && !isDeleted && (
          <div
            role="group"
            aria-label="Add a reaction"
            className={cn('absolute top-full z-10 mt-1 flex gap-0.5 rounded-full border border-border bg-surface p-1 shadow-md', mine ? 'right-0' : 'left-0')}
          >
            {QUICK_EMOJIS.map(e => (
              <button
                key={e}
                type="button"
                onClick={() => toggleReaction(e)}
                aria-label={`React with ${e}`}
                className="flex size-9 items-center justify-center rounded-full text-lg transition-transform duration-fast hover:scale-110 hover:bg-surface-raised motion-reduce:hover:scale-100"
              >
                {e}
              </button>
            ))}
          </div>
        )}

        {endsRun && (
          <p className={cn('num mt-1 px-1 text-xs text-text-tertiary', mine && 'text-right')}>
            <time dateTime={message.created_at}>{formatTime(message.created_at)}</time>
            {message.edited_at ? ' · edited' : ''}
          </p>
        )}
      </div>

      {!mine && !isDeleted && <BubbleActions open={sheetOpen} onOpenChange={setSheetOpen} optionsLabel={optionsLabel} onReact={() => setShowPicker(v => !v)} onPickEmoji={toggleReaction} onReply={onReply} busy={busy} />}
    </div>
  )
}

/** Fine pointer with hover (mouse/trackpad) keeps the quick hover row;
 *  touch gets one "⋯" per bubble that opens a bottom sheet of 48 px rows. */
const HOVER_ONLY = 'hidden [@media(hover:hover)_and_(pointer:fine)]:flex'
const TOUCH_ONLY = '[@media(hover:hover)_and_(pointer:fine)]:hidden'

function BubbleActions({
  mine, onReact, onPickEmoji, onReply, onEdit, onDelete, busy, open, onOpenChange, optionsLabel,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** e.g. "Options for Ama's message, 10:42" */
  optionsLabel: string
  mine?: boolean
  onReact: () => void
  onPickEmoji: (emoji: string) => void
  onReply: () => void
  onEdit?: () => void
  onDelete?: () => void
  busy?: boolean
}) {
  const setOpen = onOpenChange
  // Run the action after the sheet has closed, so focus and dialogs behave.
  const run = (fn?: () => void) => () => { setOpen(false); if (fn) setTimeout(fn, 0) }
  const row = 'flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-left text-[15px] font-medium text-text-primary transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken [&_svg]:size-5 [&_svg]:text-text-secondary'

  return (
    <>
      <div className={cn(HOVER_ONLY, 'shrink-0 items-center gap-0.5 self-center opacity-0 transition-opacity duration-fast focus-within:opacity-100 group-hover:opacity-100')}>
        <IconButton label="React" icon={<Smile />} size="xs" onClick={onReact} />
        <IconButton label="Reply" icon={<CornerUpLeft />} size="xs" onClick={onReply} />
        {mine && onEdit && <IconButton label="Edit message" icon={<Pencil />} size="xs" onClick={onEdit} />}
        {mine && onDelete && (
          <IconButton label="Delete message" icon={<Trash2 />} size="xs" variant="danger-ghost" onClick={onDelete} disabled={busy} />
        )}
      </div>

      {/* Touch: no permanent button. Long-press the bubble, or reach this
          by keyboard / switch access, where it appears on focus. */}
      <span className={cn(TOUCH_ONLY, 'sr-only shrink-0 self-center focus-within:not-sr-only')}>
        <IconButton
          label={optionsLabel}
          icon={<MoreHorizontal />}
          size="md"
          className="rounded-full text-text-secondary"
          onClick={() => setOpen(true)}
        />
      </span>
      <Sheet open={open} onOpenChange={setOpen}>
        <BottomSheet title="Message" hideTitle>
          <div role="group" aria-label="Add a reaction" className="mb-2 flex justify-between gap-1">
            {QUICK_EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={run(() => onPickEmoji(e))}
                aria-label={`React with ${e}`}
                className="flex size-12 items-center justify-center rounded-full bg-surface-raised text-xl active:bg-surface-sunken"
              >
                {e}
              </button>
            ))}
          </div>
          <div className="flex flex-col">
            <button type="button" className={row} onClick={run(onReply)}>
              <CornerUpLeft aria-hidden="true" /> Reply
            </button>
            {mine && onEdit && (
              <button type="button" className={row} onClick={run(onEdit)}>
                <Pencil aria-hidden="true" /> Edit message
              </button>
            )}
            {mine && onDelete && (
              <button type="button" className={cn(row, 'text-danger [&_svg]:text-danger')} onClick={run(onDelete)} disabled={busy}>
                <Trash2 aria-hidden="true" /> Delete message
              </button>
            )}
          </div>
        </BottomSheet>
      </Sheet>
    </>
  )
}

/* ── helpers ─────────────────────────────────────────────────────────────── */

/** Messages from the same sender within 5 minutes read as one run. */
function sameRun(a: Message, b: Message): boolean {
  return a.sender_id === b.sender_id
    && Math.abs(new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) < 5 * 60_000
}

function fmtClock(s: number): string {
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

function aggregateReactions(rs: Reaction[], currentUserId?: string)
  : { emoji: string; count: number; mineActive: boolean }[] {
  const map = new Map<string, { count: number; mine: boolean }>()
  for (const r of rs) {
    const cur = map.get(r.emoji) ?? { count: 0, mine: false }
    cur.count += 1
    if (currentUserId && r.user_id === currentUserId) cur.mine = true
    map.set(r.emoji, cur)
  }
  return Array.from(map.entries()).map(([emoji, v]) => ({ emoji, count: v.count, mineActive: v.mine }))
}

function groupByDate(messages: Message[]): { label: string; messages: Message[] }[] {
  const groups: { label: string; messages: Message[] }[] = []
  for (const m of messages) {
    const label = dayLabel(m.created_at)
    const last = groups[groups.length - 1]
    if (last && last.label === label) last.messages.push(m)
    else groups.push({ label, messages: [m] })
  }
  return groups
}
