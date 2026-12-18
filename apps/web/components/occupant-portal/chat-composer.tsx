'use client'

import * as React from 'react'
import { ArrowUp, Loader2, Paperclip, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * The resident portal's one message composer (request threads today; the
 * spec ops is asked to mirror in components/messages/thread-view).
 *
 *   [📎 44]  [ text field that grows, 44 min, pill, 3:1 border ]  [↑ 44]
 *
 * Presentation only: the parent owns the text, files and the submit call.
 * Place it at the bottom of a flex column; it never positions itself.
 */
export interface ChatComposerProps {
  value: string
  onChange: (v: string) => void
  onSubmit: () => void | Promise<void>
  busy?: boolean
  error?: string | null
  placeholder?: string
  /** Omit to hide the attach button */
  files?: File[]
  onFilesChange?: (files: File[]) => void
  accept?: string
  maxFiles?: number
  className?: string
  label?: string
}

export function ChatComposer({
  value,
  onChange,
  onSubmit,
  busy,
  error,
  placeholder = 'Write a message',
  files,
  onFilesChange,
  accept = 'image/*,application/pdf',
  maxFiles = 5,
  className,
  label = 'Send a message',
}: ChatComposerProps) {
  const fileRef = React.useRef<HTMLInputElement>(null)
  const areaRef = React.useRef<HTMLTextAreaElement>(null)
  const canAttach = !!onFilesChange
  const empty = !value.trim() && (files?.length ?? 0) === 0

  // Grow with the text (up to ~6 lines), for browsers without field-sizing.
  React.useLayoutEffect(() => {
    const el = areaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [value])

  // Clear the native picker once the parent empties the list after sending.
  React.useEffect(() => {
    if ((files?.length ?? 0) === 0 && fileRef.current) fileRef.current.value = ''
  }, [files])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (empty || busy) return
    void onSubmit()
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends on a keyboard; Shift+Enter adds a line. Phones keep Enter as a new line.
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(hover: hover)').matches) {
      e.preventDefault()
      if (!empty && !busy) void onSubmit()
    }
  }

  return (
    <form onSubmit={submit} aria-label={label} className={cn('border-t border-border bg-surface px-3 py-2', className)}>
      {error && <p role="alert" className="mb-2 px-1 text-[13px] font-medium text-danger">Couldn’t send: {error}</p>}

      {files && files.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5 px-1" aria-label="Attachments">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="inline-flex h-8 max-w-full items-center gap-1 rounded-full border border-border bg-surface-raised pl-3 text-[13px] text-text-secondary">
              <span className="max-w-[180px] truncate">{f.name}</span>
              <button
                type="button"
                onClick={() => onFilesChange?.(files.filter((_, j) => j !== i))}
                aria-label={`Remove ${f.name}`}
                className="-my-1.5 flex size-11 items-center justify-center rounded-full text-text-tertiary hover:text-text-primary"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-end gap-1.5">
        {canAttach && (
          <>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Attach photos or files"
              title="Attach photos or files"
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors duration-fast hover:bg-surface-sunken hover:text-text-primary"
            >
              <Paperclip className="size-5" aria-hidden="true" />
            </button>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept={accept}
              tabIndex={-1}
              aria-hidden="true"
              className="hidden"
              onChange={(e) => onFilesChange?.(Array.from(e.target.files ?? []).slice(0, maxFiles))}
            />
          </>
        )}

        <textarea
          ref={areaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-label="Message"
          maxLength={4000}
          className={cn(
            'min-h-11 min-w-0 flex-1 resize-none rounded-[22px] border border-border-input bg-surface px-4 py-[11px] text-base leading-5 text-text-primary',
            'placeholder:text-text-placeholder [field-sizing:content] max-h-40',
            'focus:outline-none focus:border-[rgb(var(--prop-text))] focus:shadow-[0_0_0_2px_rgb(var(--prop-text))]',
            'transition-[border-color,box-shadow] duration-fast',
          )}
        />

        <button
          type="submit"
          disabled={empty || busy}
          aria-label={busy ? 'Sending' : 'Send'}
          className={cn(
            'flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-fast',
            empty || busy ? 'bg-surface-sunken text-text-tertiary' : 'bg-prop text-prop-ink hover:bg-prop-hover',
          )}
        >
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <ArrowUp className="size-5" aria-hidden="true" />}
        </button>
      </div>
    </form>
  )
}
