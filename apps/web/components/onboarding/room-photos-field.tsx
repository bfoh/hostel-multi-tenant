'use client'

import { useRef, useState } from 'react'
import { ImagePlus, Loader2, X } from 'lucide-react'
import { downscaleImage } from '@/lib/downscale-image'

const MAX_PHOTOS = 12

/**
 * Upload a phone photo for onboarding: shrunk in the browser first (phone
 * cameras make 3–12 MB files; the routes accept 2–4 MB), then sent to
 * `endpoint` under `field`. Returns the stored URL.
 */
export async function uploadOnboardingPhoto(
  file: File,
  { endpoint, field, tenantId, urlKey }: { endpoint: string; field: string; tenantId: string; urlKey: string },
): Promise<string> {
  const small = await downscaleImage(file, 2000, 0.85)
  if (!small) throw new Error('That photo type can’t be read here. Choose a JPG or PNG photo.')
  const fd = new FormData()
  fd.set(field, new File([small], `${(file.name.replace(/\.[^.]+$/, '') || 'photo').slice(0, 50)}.jpg`, { type: 'image/jpeg' }))
  fd.set('tenantId', tenantId)
  const res = await fetch(endpoint, { method: 'POST', body: fd })
  const json = await res.json().catch(() => null) as Record<string, unknown> | null
  if (!res.ok) throw new Error(typeof json?.error === 'string' ? json.error : 'Upload failed. Try again.')
  return String(json?.[urlKey] ?? '')
}

/**
 * Onboarding-time room-type photo picker, as a controlled component: there's
 * no room_categories row yet, so the URL list lives in the wizard's state and
 * is saved when /api/onboarding/complete creates the real row. Pick several
 * photos at once; each is shrunk and uploaded in turn.
 */
export function RoomPhotosField({ tenantId, value, onChange, label = 'Photos of this room' }: {
  tenantId: string
  value:    string[]
  onChange: (urls: string[]) => void
  label?:   string
}) {
  const [pending, setPending] = useState(0)
  const [err, setErr] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const ref = useRef<HTMLInputElement>(null)
  // onChange from the parent closes over an old `value`; keep the live list here.
  const live = useRef(value)
  live.current = value

  const onPick: React.ChangeEventHandler<HTMLInputElement> = async (e) => {
    const files = Array.from(e.target.files ?? []).slice(0, MAX_PHOTOS - value.length)
    if (ref.current) ref.current.value = ''
    if (!files.length) return
    setErr(null)
    setPending(files.length)
    for (const file of files) {
      try {
        const url = await uploadOnboardingPhoto(file, { endpoint: '/api/onboarding/room-photos', field: 'file', tenantId, urlKey: 'url' })
        live.current = [...live.current, url]
        onChange(live.current)
      } catch (e: any) {
        setErr(e?.message ?? 'Upload failed. Try again.')
      }
      setPending((n) => n - 1)
    }
  }

  async function removePhoto(url: string) {
    setRemoving(url); setErr(null)
    const res = await fetch('/api/onboarding/room-photos', {
      method:  'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ url, tenantId }),
    })
    setRemoving(null)
    if (!res.ok) {
      const j = await res.json().catch(() => null) as any
      setErr(j?.error ?? 'Couldn’t remove that photo. Try again.')
      return
    }
    onChange(live.current.filter((u) => u !== url))
  }

  const busy = pending > 0
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-text-primary">{label} <span className="font-normal text-text-tertiary">(optional)</span></p>
      <p className="text-[13px] text-text-tertiary">
        Guests see these on your listing. Pick several at once, straight from your phone.
      </p>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {value.map((url, i) => (
          <div key={url} className="group relative aspect-square overflow-hidden rounded-lg ring-1 ring-inset ring-black/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`Room photo ${i + 1}`} className="h-full w-full object-cover" />
            {i === 0 && (
              <span className="absolute bottom-1.5 left-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[11px] font-medium text-white">Cover</span>
            )}
            <button
              type="button"
              onClick={() => removePhoto(url)}
              disabled={removing === url}
              // 44 px tap area on phones; the visible dot stays small
              className="absolute right-0 top-0 flex size-11 items-center justify-center text-white opacity-100 transition-opacity focus-visible:opacity-100 disabled:opacity-100 md:size-9 md:opacity-0 md:group-hover:opacity-100"
              aria-label={`Remove photo ${i + 1}`}
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-black/65 md:size-7">
                {removing === url ? <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <X className="h-3.5 w-3.5" aria-hidden="true" />}
              </span>
            </button>
          </div>
        ))}

        {Array.from({ length: pending }).map((_, i) => (
          <div key={`p${i}`} className="flex aspect-square items-center justify-center rounded-lg bg-surface-sunken" aria-hidden="true">
            <Loader2 className="size-5 animate-spin text-text-tertiary motion-reduce:animate-none" />
          </div>
        ))}

        {value.length + pending < MAX_PHOTOS && (
          <button
            type="button"
            onClick={() => ref.current?.click()}
            disabled={busy}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-strong bg-surface-raised px-2 text-center text-text-secondary transition-colors hover:border-brand-text hover:text-text-primary disabled:opacity-60"
          >
            <ImagePlus className="size-5" aria-hidden="true" />
            <span className="text-xs font-medium">{value.length ? 'Add more' : 'Add photos'}</span>
          </button>
        )}
      </div>

      <p aria-live="polite" className="text-[13px] text-text-tertiary">
        {busy ? `Uploading ${pending} photo${pending === 1 ? '' : 's'}…` : value.length ? `${value.length} of ${MAX_PHOTOS} photos. The first one is the cover.` : ''}
      </p>
      <input ref={ref} type="file" accept="image/*" multiple hidden onChange={onPick} aria-label={label} />
      {err && <p role="alert" className="text-[13px] text-danger">{err}</p>}
    </div>
  )
}
