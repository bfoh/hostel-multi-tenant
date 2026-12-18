'use client'

import * as React from 'react'
import { ArrowUp, Mic, Paperclip } from 'lucide-react'
import { cn } from '@/lib/utils'
import { IconButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'

/**
 * The one message composer: staff and resident threads, and the repair
 * request conversation in the resident portal.
 *
 *   [📎 44] [🎤 44]? [ pill field that grows, 3:1 focus border ] [↑ 44 round]
 *
 * Presentation only. The parent owns the text, uploads and the send call;
 * `above` holds reply previews, attachment chips and errors. Pass `onAttach`
 * to show the attach button (it should click your hidden file input) and
 * `onRecord` only where voice notes are supported.
 *
 * Enter sends on a hardware keyboard; Shift+Enter adds a line. On touch
 * keyboards Enter adds a line and the send button sends.
 */
export interface MessageComposerProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void | Promise<void>
  /** Defaults to "has text" */
  canSend?: boolean
  busy?: boolean
  placeholder?: string
  /** Form label for screen readers */
  label?: string
  onAttach?: () => void
  attachDisabled?: boolean
  onRecord?: () => void
  /** Reply preview, attachment chips, errors: shown above the controls */
  above?: React.ReactNode
  /** Replaces the controls row (e.g. a recording bar) */
  replaceControls?: React.ReactNode
  className?: string
}

export function MessageComposer({
  value,
  onChange,
  onSubmit,
  canSend,
  busy = false,
  placeholder = 'Write a message',
  label = 'Send a message',
  onAttach,
  attachDisabled,
  onRecord,
  above,
  replaceControls,
  className,
}: MessageComposerProps) {
  const ready = (canSend ?? !!value.trim()) && !busy

  function submit(e?: React.FormEvent) {
    e?.preventDefault()
    if (ready) void onSubmit()
  }

  return (
    <form
      onSubmit={submit}
      aria-label={label}
      className={cn('shrink-0 border-t border-border bg-surface px-3 py-2.5 sm:px-4', className)}
    >
      {above}
      {replaceControls ?? (
        <div className="flex items-end gap-1.5">
          {onAttach && (
            <IconButton
              label="Attach a file"
              icon={<Paperclip />}
              size="lg"
              className="shrink-0 rounded-full"
              onClick={onAttach}
              disabled={attachDisabled}
            />
          )}
          {onRecord && (
            <IconButton label="Record a voice note" icon={<Mic />} size="lg" className="shrink-0 rounded-full" onClick={onRecord} />
          )}
          <Textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing &&
                window.matchMedia('(hover: hover) and (pointer: fine)').matches
              ) {
                e.preventDefault()
                submit()
              }
            }}
            rows={1}
            autoGrow
            placeholder={placeholder}
            aria-label="Message"
            className="max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-[22px] px-4 py-[11px] text-base leading-5 md:text-[15px]"
          />
          <IconButton
            type="submit"
            label={busy ? 'Sending' : 'Send'}
            icon={<ArrowUp />}
            variant="primary"
            size="lg"
            className="shrink-0 rounded-full"
            loading={busy}
            disabled={!ready}
          />
        </div>
      )}
    </form>
  )
}
