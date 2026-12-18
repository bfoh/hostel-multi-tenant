'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

/** A code sample on Plum, monospace, with a copy button (developer docs). */
export function CodeBlock({ children, label }: { children: string; label?: string }) {
  const code = children.trim()
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      /* clipboard blocked: the text is still selectable */
    }
  }

  return (
    <div className="relative overflow-hidden rounded-2xl bg-bd-plum">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 py-1 pl-4 pr-1">
        <span className="text-[13px] font-medium text-white/70">{label ?? 'Example'}</span>
        <button
          type="button"
          onClick={copy}
          className="bd-focus-on-dark inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
        >
          {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-4 text-[13px] leading-relaxed text-white/90">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  )
}
