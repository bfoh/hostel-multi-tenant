'use client'

import { useState, useRef } from 'react'
import { ChatFrame, Composer, MessageBubble, MessageList, RetryButton, SuggestionChips } from './chat-ui'

interface Message {
  role: 'user' | 'assistant'
  content: string
  streaming?: boolean
  /** Set on the message that reports a failed request (shows Try again) */
  error?: boolean
}

// Sample questions a guest might ask; tapping one sends it.
const SUGGESTIONS = ['Is a room free this weekend?', 'How much is a single room?', 'What time is check-in?']

const INITIAL_MESSAGE: Message = {
  role: 'assistant',
  content: "Hello! I'm your booking assistant. I can help you check room availability, pricing, and answer questions about our hostel. How can I help you today?",
}

export function ChatWidget() {
  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE])
  const [input, setInput]       = useState('')
  const [loading, setLoading]   = useState(false)
  const inputRef  = useRef<HTMLTextAreaElement>(null)

  async function send(override?: string) {
    const text = (override ?? input).trim()
    if (!text || loading) return

    const userMsg: Message = { role: 'user', content: text }
    setMessages((prev) => [...prev, userMsg])
    setInput('')

    // Build conversation history (exclude INITIAL_MESSAGE system intro for API)
    const history = [...messages, userMsg]
      .filter((m) => !(m === INITIAL_MESSAGE))
      .map((m) => ({ role: m.role, content: m.content }))

    await run(history)
  }

  /** Re-sends the same conversation after a failed request. */
  async function retry() {
    if (loading) return
    const kept = messages.filter((m) => !m.error)
    setMessages(kept)
    const history = kept
      .filter((m) => !(m === INITIAL_MESSAGE))
      .map((m) => ({ role: m.role, content: m.content }))
    await run(history)
  }

  async function run(history: { role: Message['role']; content: string }[]) {
    setLoading(true)

    // Add streaming placeholder
    setMessages((prev) => [...prev, { role: 'assistant', content: '', streaming: true }])

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
      })
      if (!res.ok || !res.body) {
        throw new Error(await res.text())
      }

      const reader  = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let accumulated = ''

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
          try {
            const evt = JSON.parse(data)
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
          } catch (e: any) {
            if (e.message && !e.message.includes('JSON')) throw e
          }
        }
      }

      // Finalise — remove streaming flag
      setMessages((prev) => {
        const next = [...prev]
        const last = next[next.length - 1]
        if (last?.streaming) next[next.length - 1] = { role: 'assistant', content: accumulated || '…' }
        return next
      })
    } catch (err: any) {
      setMessages((prev) => {
        const next = [...prev.filter((m) => !m.streaming)]
        next.push({ role: 'assistant', content: `Sorry, I encountered an error. Please try again. (${err.message})`, error: true })
        return next
      })
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const onlyIntro = messages.length === 1

  return (
    <ChatFrame title="AI booking assistant" subtitle="What guests see when they chat on your page">
      <MessageList watch={messages}>
        {messages.map((msg, i) => (
          <MessageBubble
            key={i}
            role={msg.role}
            streaming={msg.streaming}
            tone={msg.error ? 'error' : 'default'}
            after={msg.error && i === messages.length - 1 ? <RetryButton onClick={retry} disabled={loading} /> : undefined}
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
        label="Message the booking assistant"
        placeholder="Ask about rooms, pricing or policies…"
        footnote="AI can make mistakes. Check important details with staff."
      />
    </ChatFrame>
  )
}
