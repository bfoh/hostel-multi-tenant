'use client'

import { useRef, useState } from 'react'
import { Upload, Loader2, X, ImageIcon } from 'lucide-react'

const MAX_PHOTOS = 12

export function RoomPhotosUpload({ categoryId, initialUrls }: {
  categoryId:  string
  initialUrls: string[]
}) {
  const [urls, setUrls]   = useState(initialUrls)
  const [busy, setBusy]   = useState(false)
  const [err, setErr]     = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const ref = useRef<HTMLInputElement>(null)

  const onPick: React.ChangeEventHandler<HTMLInputElement> = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true); setErr(null)
    const fd = new FormData()
    fd.set('file', file)
    const res = await fetch(`/api/room-categories/${categoryId}/photos`, { method: 'POST', body: fd })
    setBusy(false)
    if (ref.current) ref.current.value = ''
    if (!res.ok) {
      const j = await res.json().catch(() => null) as any
      setErr(j?.error ?? 'Upload failed')
      return
    }
    const { image_urls } = await res.json()
    setUrls(image_urls)
  }

  async function removePhoto(url: string) {
    setRemoving(url); setErr(null)
    const res = await fetch(`/api/room-categories/${categoryId}/photos`, {
      method:  'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ url }),
    })
    setRemoving(null)
    if (!res.ok) {
      const j = await res.json().catch(() => null) as any
      setErr(j?.error ?? 'Failed to remove photo')
      return
    }
    const { image_urls } = await res.json()
    setUrls(image_urls)
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-text-tertiary">
        Use your own photos of this room type, landscape and in daylight. Up to {MAX_PHOTOS} photos, 4 MB each.
      </p>

      <ul role="list" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {urls.map((url) => (
          <li key={url} className="group relative aspect-[4/3] overflow-hidden rounded-md border border-border bg-surface-sunken">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="size-full object-cover" />
            <button
              type="button"
              onClick={() => removePhoto(url)}
              disabled={removing === url}
              className="absolute right-1.5 top-1.5 flex size-8 items-center justify-center rounded-full bg-surface/90 text-text-primary shadow-sm transition-opacity focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100 disabled:opacity-100"
              aria-label="Remove photo"
            >
              {removing === url ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
            </button>
          </li>
        ))}

        {urls.length < MAX_PHOTOS && (
          <li>
            <button
              type="button"
              onClick={() => ref.current?.click()}
              disabled={busy}
              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-border-strong text-text-secondary transition-colors hover:border-brand-text hover:text-brand-text disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-5 animate-spin" /> : urls.length ? <Upload className="size-5" /> : <ImageIcon className="size-5" />}
              <span className="text-xs font-medium">{busy ? 'Uploading…' : 'Add photo'}</span>
            </button>
          </li>
        )}
      </ul>

      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onPick} />
      {err && <p role="alert" className="text-[13px] text-danger">{err}</p>}
    </div>
  )
}
