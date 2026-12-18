'use client'

import { useState, useRef } from 'react'
import { ArrowUp, Paperclip, X } from 'lucide-react'
import { IconButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'

/**
 * Staff reply composer for a maintenance request. Mirrors the one composer
 * style (guest portal ChatComposer, messages thread view): 44 px round attach,
 * a pill field that grows as you type, brand-text focus border, 44 px round send.
 */
export function StaffMessageForm({ requestId }: { requestId: string }) {
  const [body, setBody]   = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy]   = useState(false)
  const [err, setErr]     = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!body.trim() && files.length === 0) return
    setErr(null); setBusy(true)
    const fd = new FormData()
    if (body.trim()) fd.set('body', body.trim())
    files.forEach(f => fd.append('files', f))
    const res = await fetch(`/api/maintenance/${requestId}/messages`, { method: 'POST', body: fd })
    setBusy(false)
    if (!res.ok) {
      const j = await res.json().catch(() => null) as any
      setErr(j?.error ?? 'Couldn’t send. Try again.'); return
    }
    setBody(''); setFiles([])
    if (fileRef.current) fileRef.current.value = ''
  }

  const onPickFiles: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    setFiles(Array.from(e.target.files ?? []).slice(0, 5))
  }

  const empty = !body.trim() && files.length === 0

  return (
    <form onSubmit={submit} aria-label="Reply to resident" className="border-t border-border bg-surface px-3 py-3 sm:px-4">
      {err && <p role="alert" className="mb-2 px-1 text-[13px] font-medium text-danger">Couldn’t send: {err}</p>}
      {files.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5 px-1" aria-label="Attachments">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="inline-flex h-8 max-w-full items-center gap-1 rounded-full border border-border bg-surface-raised pl-3 text-[13px] text-text-secondary">
              <span className="max-w-[180px] truncate">{f.name}</span>
              <button
                type="button"
                aria-label={`Remove ${f.name}`}
                onClick={() => setFiles(files.filter((_, j) => j !== i))}
                className="-my-1.5 flex size-11 items-center justify-center rounded-full text-text-tertiary hover:text-text-primary"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-1.5 sm:gap-2">
        <IconButton
          label="Attach photos or a PDF"
          icon={<Paperclip />}
          size="lg"
          className="shrink-0 rounded-full"
          onClick={() => fileRef.current?.click()}
        />
        <input ref={fileRef} type="file" multiple accept="image/*,application/pdf" hidden tabIndex={-1} aria-hidden="true" onChange={onPickFiles} />
        <Textarea
          aria-label="Message"
          value={body}
          onChange={e => setBody(e.target.value)}
          rows={1}
          maxLength={2000}
          placeholder="Reply to the resident"
          autoGrow
          className="max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-[22px] px-4 py-[11px] leading-5"
        />
        <IconButton
          type="submit"
          label={busy ? 'Sending' : 'Send reply'}
          icon={<ArrowUp />}
          variant="primary"
          size="lg"
          className="shrink-0 rounded-full"
          loading={busy}
          disabled={busy || empty}
        />
      </div>
    </form>
  )
}
