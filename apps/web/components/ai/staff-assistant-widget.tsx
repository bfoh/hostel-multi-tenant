'use client'

import { useState, useRef } from 'react'
import { Check, ShieldAlert, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ChatFrame, Composer, MessageBubble, MessageList, RetryButton, SuggestionChips } from './chat-ui'

interface PendingAction {
  id:    string
  name:  string
  input: Record<string, unknown>
}

interface Message {
  role: 'user' | 'assistant'
  content: string
  streaming?: boolean
  pending?: PendingAction
  resolved?: 'approved' | 'declined'
  /** Set on the message that reports a failed request (shows Try again) */
  error?: boolean
}

// Sample requests; tapping one sends it.
// Each prompt maps to a real tool: availability, lookup by booking reference, check-in.
const SUGGESTIONS = ['Is anything available this weekend?', 'Look up a booking by its reference', 'Check a guest in']

const ACTION_LABEL: Record<string, string> = {
  create_booking: 'Create booking',
  cancel_booking: 'Cancel booking',
  add_charge:     'Add charge',
  check_in:       'Check in guest',
  check_out:      'Check out guest',
}

const INITIAL_MESSAGE: Message = {
  role: 'assistant',
  content: "Hi! I can look up bookings and check availability. I can also create or cancel bookings, check guests in or out, and add extra charges to a guest's bill, but only after you confirm. What do you need?",
}

/**
 * Staff-facing counterpart to components/ai/chat-widget.tsx, talking to
 * /api/ai/staff-assistant instead of the unauthenticated guest route.
 * Every write action arrives as a `confirm` SSE event instead of already
 * having run — this renders it as an ActionCard the staff member must
 * explicitly approve or decline before anything actually changes.
 */
export function StaffAssistantWidget() {
  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE])
  const [input, setInput]       = useState('')
  const [loading, setLoading]   = useState(false)
  const inputRef  = useRef<HTMLTextAreaElement>(null)
  const lastBody  = useRef<Record<string, unknown> | null>(null)

  function historyForApi(msgs: Message[]) {
    return msgs
      .filter((m) => m !== INITIAL_MESSAGE && !m.pending)
      .map((m) => ({ role: m.role, content: m.content }))
  }

  async function streamResponse(body: Record<string, unknown>) {
    lastBody.current = body
    setLoading(true)
    setMessages((prev) => [...prev, { role: 'assistant', content: '', streaming: true }])

    try {
      const res = await fetch('/api/ai/staff-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok || !res.body) throw new Error(await res.text())

      const reader  = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let accumulated = ''
      let pending: PendingAction | undefined

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (data === '[DONE]') continue
          let evt: any
          try { evt = JSON.parse(data) } catch { continue }

          if (evt.error) throw new Error(evt.error)

          if (evt.text) {
            accumulated += evt.text
            setMessages((prev) => {
              const next = [...prev]
              const last = next[next.length - 1]
              if (last?.streaming) next[next.length - 1] = { ...last, content: accumulated }
              return next
            })
          }

          if (evt.confirm) {
            pending = evt.confirm
          }
        }
      }

      setMessages((prev) => {
        const next = [...prev]
        const last = next[next.length - 1]
        if (last?.streaming) {
          next[next.length - 1] = pending
            ? { role: 'assistant', content: accumulated, pending }
            : { role: 'assistant', content: accumulated || '…' }
        }
        return next
      })
    } catch (err: any) {
      setMessages((prev) => {
        const next = prev.filter((m) => !m.streaming)
        next.push({ role: 'assistant', content: `Sorry, something went wrong. (${err.message})`, error: true })
        return next
      })
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  /** Re-sends the request that failed, unchanged. */
  async function retry() {
    if (loading || !lastBody.current) return
    setMessages((prev) => prev.filter((m) => !m.error))
    await streamResponse(lastBody.current)
  }

  async function send(override?: string) {
    const text = (override ?? input).trim()
    if (!text || loading) return
    const userMsg: Message = { role: 'user', content: text }
    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)
    setInput('')
    await streamResponse({ messages: historyForApi(nextMessages) })
  }

  async function resolveAction(msgIndex: number, approved: boolean) {
    const msg = messages[msgIndex]
    if (!msg.pending) return

    setMessages((prev) => prev.map((m, i) => (i === msgIndex ? { ...m, resolved: approved ? 'approved' : 'declined' } : m)))

    const replayAssistantTurn = {
      role: 'assistant' as const,
      content: [
        ...(msg.content ? [{ type: 'text', text: msg.content }] : []),
        { type: 'tool_use', id: msg.pending.id, name: msg.pending.name, input: msg.pending.input },
      ],
    }

    await streamResponse({
      messages: [...historyForApi(messages.slice(0, msgIndex)), replayAssistantTurn],
      resolvedToolUse: { ...msg.pending, approved },
    })
  }

  const onlyIntro = messages.length === 1

  return (
    <ChatFrame title="Ask about bookings and rooms" subtitle="Nothing changes until you confirm it">
      <MessageList watch={messages}>
        {messages.map((msg, i) => (
          <MessageBubble
            key={i}
            role={msg.role}
            streaming={msg.streaming}
            tone={msg.error ? 'error' : 'default'}
            after={
              <>
                {msg.pending && (
                  <ActionCard
                    pending={msg.pending}
                    resolved={msg.resolved}
                    disabled={loading}
                    onConfirm={() => resolveAction(i, true)}
                    onDecline={() => resolveAction(i, false)}
                  />
                )}
                {msg.error && i === messages.length - 1 && <RetryButton onClick={retry} disabled={loading} />}
              </>
            }
          >
            {msg.content}
          </MessageBubble>
        ))}
        {onlyIntro && (
          <li>
            <SuggestionChips suggestions={SUGGESTIONS} onPick={(q) => send(q)} disabled={loading} />
          </li>
        )}
      </MessageList>
      <Composer
        inputRef={inputRef}
        value={input}
        onChange={setInput}
        onSend={() => send()}
        loading={loading}
        label="Message the staff assistant"
        placeholder="e.g. Is anything available this weekend?"
        footnote="AI can make mistakes. Check details before you confirm."
      />
    </ChatFrame>
  )
}

/** A write action the assistant wants to take. Nothing runs until Confirm. */
function ActionCard({
  pending,
  resolved,
  disabled,
  onConfirm,
  onDecline,
}: {
  pending: PendingAction
  resolved?: 'approved' | 'declined'
  disabled?: boolean
  onConfirm: () => void
  onDecline: () => void
}) {
  const entries = Object.entries(pending.input)
  return (
    <div className="w-full min-w-[16rem] rounded-lg border border-warning-border bg-surface">
      <div className="flex items-center gap-2 rounded-t-lg border-b border-warning-border bg-warning-subtle px-3.5 py-2 text-[13px] font-semibold text-warning">
        <ShieldAlert className="size-4" aria-hidden="true" />
        {ACTION_LABEL[pending.name] ?? pending.name}
        {!resolved && <span className="ml-auto text-xs font-medium">Needs your OK</span>}
      </div>
      {entries.length > 0 && (
        <dl className="divide-y divide-border-muted px-3.5">
          {entries.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 py-2 text-[13px]">
              <dt className="shrink-0 text-text-tertiary first-letter:uppercase">{k.replace(/_/g, ' ')}</dt>
              <dd className="min-w-0 truncate text-right font-medium text-text-primary">{String(v)}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="border-t border-border-muted px-3.5 py-2.5">
        {!resolved ? (
          <div className="flex gap-2">
            <Button size="sm" leadingIcon={<Check />} onClick={onConfirm} disabled={disabled}>
              Confirm
            </Button>
            <Button size="sm" variant="secondary" leadingIcon={<X />} onClick={onDecline} disabled={disabled}>
              Decline
            </Button>
          </div>
        ) : (
          <p className={`flex items-center gap-1.5 text-[13px] font-medium ${resolved === 'approved' ? 'text-success' : 'text-text-tertiary'}`}>
            {resolved === 'approved' ? <Check className="size-4" aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
            {resolved === 'approved' ? 'Confirmed' : 'Declined'}
          </p>
        )}
      </div>
    </div>
  )
}
