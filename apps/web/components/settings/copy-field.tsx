'use client'

import * as React from 'react'
import { Check, Copy } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { IconButton } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'
import { cn } from '@/lib/utils'

/**
 * A read-only value (URL, key, code) with a copy button.
 * Mono, because people compare these character by character.
 */
export function CopyField({
  value,
  label = 'Copy',
  multiline = false,
  className,
  id,
}: {
  value: string
  label?: string
  multiline?: boolean
  className?: string
  id?: string
}) {
  const [copied, setCopied] = React.useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error('Couldn’t copy', 'Select the text and copy it by hand.')
    }
  }

  if (multiline) {
    return (
      <div className={cn('relative', className)}>
        <pre
          id={id}
          className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-md border border-border bg-surface-raised px-3 py-2.5 pr-12 font-mono text-[13px] leading-5 text-text-primary"
        >
          {value}
        </pre>
        <IconButton
          label={copied ? 'Copied' : label}
          icon={copied ? <Check className="text-success" /> : <Copy />}
          size="sm"
          variant="ghost"
          onClick={copy}
          className="absolute right-1.5 top-1.5"
        />
      </div>
    )
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Input id={id} readOnly value={value} className="font-mono text-[13px]" onFocus={(e) => e.currentTarget.select()} />
      <IconButton
        label={copied ? 'Copied' : label}
        icon={copied ? <Check className="text-success" /> : <Copy />}
        variant="secondary"
        onClick={copy}
      />
    </div>
  )
}
