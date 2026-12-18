'use client'

import * as React from 'react'
import { ArrowUp, Bot, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'

/**
 * Shared presentation for the two AI chats (booking assistant preview and
 * staff assistant). Pure UI: the widgets own their streaming logic.
 * Colours come from --color-brand*, so they follow the property colour
 * and stay teal by default (never violet in the owner app).
 */

export function ChatFrame({
  title,
  subtitle,
  className,
  children,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <section
      aria-label={typeof title === 'string' ? title : 'Chat'}
      className={cn(
        // Phones: fills its parent (the page makes it full height, input
        // pinned above the tab bar). Desktop: a fixed, comfortable height.
        'flex min-h-[20rem] flex-col overflow-hidden rounded-lg border border-border bg-surface max-lg:h-full lg:h-[min(640px,calc(100dvh-15rem))] lg:min-h-[440px]',
        className,
      )}
    >
      <header className="flex shrink-0 items-center gap-3 border-b border-border-muted px-4 py-3">
        <AssistantMark />
        <div className="min-w-0">
          <h2 className="truncate font-sans text-sm font-semibold text-text-primary">{title}</h2>
          {subtitle && <p className="truncate text-xs text-text-tertiary">{subtitle}</p>}
        </div>
      </header>
      {children}
    </section>
  )
}

export function AssistantMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-brand-subtle text-brand',
        size === 'md' ? 'size-8 [&_svg]:size-4' : 'size-7 [&_svg]:size-3.5',
      )}
    >
      <Bot />
    </span>
  )
}

/** Scrolling message list; keeps the newest message in view. */
export function MessageList({ children, watch }: { children: React.ReactNode; watch: unknown }) {
  const bottomRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    bottomRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'end' })
  }, [watch])
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-surface-raised/50 px-3 py-4 sm:px-4">
      <ol className="flex flex-col gap-4" aria-live="polite" aria-relevant="additions text">
        {children}
      </ol>
      <div ref={bottomRef} />
    </div>
  )
}

export function MessageBubble({
  role,
  streaming,
  tone = 'default',
  children,
  after,
}: {
  role: 'user' | 'assistant'
  streaming?: boolean
  tone?: 'default' | 'error'
  children?: React.ReactNode
  /** Extra content under the bubble (action cards, retry) */
  after?: React.ReactNode
}) {
  const isUser = role === 'user'
  const empty = !children || (typeof children === 'string' && children.length === 0)
  return (
    <li className={cn('flex gap-2.5', isUser ? 'justify-end' : 'justify-start')}>
      {!isUser && <AssistantMark size="sm" />}
      <div className={cn('flex min-w-0 max-w-[85%] flex-col gap-2 sm:max-w-[78%]', isUser && 'items-end')}>
        <span className="sr-only">{isUser ? 'You said:' : 'Assistant:'}</span>
        {streaming && empty ? (
          <TypingIndicator />
        ) : !empty ? (
          <div
            className={cn(
              'rounded-xl px-3.5 py-2.5 text-[15px] leading-6 md:text-sm md:leading-[22px]',
              isUser && 'rounded-br-sm bg-brand-subtle text-text-primary',
              !isUser && tone === 'default' && 'rounded-bl-sm border border-border bg-surface text-text-primary',
              !isUser && tone === 'error' && 'rounded-bl-sm border border-danger-border bg-danger-subtle text-text-primary',
            )}
          >
            <p className="whitespace-pre-wrap break-words">
              {children}
              {streaming && <span aria-hidden="true" className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse bg-current" />}
            </p>
          </div>
        ) : null}
        {after}
      </div>
    </li>
  )
}

export function TypingIndicator() {
  return (
    <div className="inline-flex items-center gap-1 rounded-xl rounded-bl-sm border border-border bg-surface px-3.5 py-3" role="status">
      <span className="sr-only">Assistant is typing</span>
      {[0, 150, 300].map((d) => (
        <span
          key={d}
          aria-hidden="true"
          className="size-1.5 animate-pulse rounded-full bg-text-tertiary"
          style={{ animationDelay: `${d}ms` }}
        />
      ))}
    </div>
  )
}

export function RetryButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <Button variant="secondary" size="sm" leadingIcon={<RefreshCw />} onClick={onClick} disabled={disabled}>
      Try again
    </Button>
  )
}

export function SuggestionChips({
  suggestions,
  onPick,
  disabled,
}: {
  suggestions: string[]
  onPick: (s: string) => void
  disabled?: boolean
}) {
  return (
    <div className="flex flex-wrap gap-2 pl-[2.375rem]" role="group" aria-label="Suggested questions">
      {suggestions.map((s) => (
        <button
          key={s}
          type="button"
          disabled={disabled}
          onClick={() => onPick(s)}
          className="inline-flex min-h-11 items-center rounded-full border border-border-strong bg-surface px-3.5 text-[13px] text-text-secondary transition-colors duration-fast hover:border-border-input hover:text-text-primary disabled:opacity-50 lg:min-h-9"
        >
          {s}
        </button>
      ))}
    </div>
  )
}

export function Composer({
  value,
  onChange,
  onSend,
  loading,
  placeholder,
  inputRef,
  footnote,
  label = 'Message',
}: {
  value: string
  onChange: (v: string) => void
  onSend: () => void
  loading?: boolean
  placeholder?: string
  inputRef?: React.Ref<HTMLTextAreaElement>
  footnote?: React.ReactNode
  label?: string
}) {
  const id = React.useId()
  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      onSend()
    }
  }
  return (
    <div className="shrink-0 border-t border-border-muted bg-surface p-3">
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          onSend()
        }}
      >
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <Textarea
          id={id}
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          rows={1}
          autoGrow
          className="min-h-11 resize-none py-2.5"
        />
        <IconButton
          type="submit"
          label={loading ? 'Sending' : 'Send message'}
          icon={<ArrowUp />}
          variant="primary"
          size="lg"
          loading={loading}
          disabled={!value.trim() || loading}
          className="size-11 shrink-0"
        />
      </form>
      {footnote && <p className="mt-2 text-center text-xs text-text-tertiary">{footnote}</p>}
    </div>
  )
}
