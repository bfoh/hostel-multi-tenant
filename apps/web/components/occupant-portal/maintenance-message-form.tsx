'use client'

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { MessageComposer } from '@/components/messages/message-composer'

/**
 * Composer for a request thread: the same MessageComposer the message
 * threads use. Phone: pinned to the bottom of the screen (the tab bar is
 * hidden on thread screens). Desktop: sticks to the bottom of the reading
 * column, never wider than it. Same request as before (FormData with
 * `body` and `files` to /api/occupant/maintenance/:id/messages).
 */
export function MaintenanceMessageForm({
  requestId,
}: {
  requestId: string
  color?:    string
}) {
  const [body, setBody]   = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy]   = useState(false)
  const [err, setErr]     = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // Clear the native picker once the list is emptied after sending.
  useEffect(() => {
    if (files.length === 0 && fileRef.current) fileRef.current.value = ''
  }, [files])

  const submit = async () => {
    if (!body.trim() && files.length === 0) return
    setErr(null); setBusy(true)
    const fd = new FormData()
    if (body.trim()) fd.set('body', body.trim())
    files.forEach(f => fd.append('files', f))
    const res = await fetch(`/api/occupant/maintenance/${requestId}/messages`, {
      method: 'POST',
      body:   fd,
    })
    setBusy(false)
    if (!res.ok) {
      const j = await res.json().catch(() => null) as any
      setErr(j?.error ?? 'Send failed')
      return
    }
    setBody('')
    setFiles([])
  }

  const above = (
    <>
      {err && <p role="alert" className="mb-2 px-1 text-[13px] font-medium text-danger">Couldn’t send: {err}</p>}
      {files.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5 px-1" aria-label="Attachments">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="inline-flex h-8 max-w-full items-center gap-1 rounded-full border border-border bg-surface-raised pl-3 text-[13px] text-text-secondary">
              <span className="max-w-[180px] truncate">{f.name}</span>
              <button
                type="button"
                onClick={() => setFiles(files.filter((_, j) => j !== i))}
                aria-label={`Remove ${f.name}`}
                className="-my-1.5 flex size-11 items-center justify-center rounded-full text-text-tertiary hover:text-text-primary"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="image/*,application/pdf"
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 5))}
      />
    </>
  )

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 bg-surface pb-[env(safe-area-inset-bottom)] sm:mx-auto sm:max-w-[720px] lg:sticky lg:bottom-4 lg:z-10 lg:mx-0 lg:max-w-none lg:bg-transparent lg:pb-0">
      <MessageComposer
        value={body}
        onChange={setBody}
        onSubmit={submit}
        canSend={!!body.trim() || files.length > 0}
        busy={busy}
        placeholder="Message the team"
        onAttach={() => fileRef.current?.click()}
        above={above}
        className="lg:rounded-lg lg:border lg:border-border lg:shadow-sm"
      />
    </div>
  )
}
