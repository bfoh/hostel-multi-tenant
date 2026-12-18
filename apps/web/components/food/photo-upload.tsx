'use client'

import { useState, useRef } from 'react'
import { ImagePlus, Loader2 } from 'lucide-react'

export function PhotoUpload({ itemId, currentUrl, onUploaded, itemName }: {
  itemId:     string
  currentUrl: string | null
  onUploaded: (url: string) => void
  itemName?:  string
}) {
  const [busy, setBusy] = useState(false)
  const [err,  setErr]  = useState<string | null>(null)
  const ref = useRef<HTMLInputElement>(null)

  const onPick: React.ChangeEventHandler<HTMLInputElement> = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true); setErr(null)
    const fd = new FormData()
    fd.set('file', file)
    const res = await fetch(`/api/menu/items/${itemId}/photo`, { method: 'POST', body: fd })
    setBusy(false)
    if (!res.ok) {
      const j = await res.json().catch(() => null) as any
      setErr(j?.error ?? 'Upload failed'); return
    }
    const { photo_url } = await res.json()
    onUploaded(photo_url)
    if (ref.current) ref.current.value = ''
  }

  const label = `${currentUrl ? 'Change' : 'Add'} photo${itemName ? ` for ${itemName}` : ''}`

  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <button
        type="button"
        onClick={() => ref.current?.click()}
        disabled={busy}
        aria-label={label}
        title={label}
        className="group relative flex size-14 items-center justify-center overflow-hidden rounded-md border border-border bg-surface-sunken text-text-tertiary transition-colors hover:border-border-strong hover:text-text-secondary disabled:opacity-60"
      >
        {currentUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={currentUrl} alt="" className="size-full object-cover" />
          : <ImagePlus className="size-5" aria-hidden="true" />}
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center bg-surface/70">
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          </span>
        )}
      </button>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onPick} />
      {err && <p role="alert" className="max-w-[7rem] text-center text-xs text-danger">{err}</p>}
    </div>
  )
}
