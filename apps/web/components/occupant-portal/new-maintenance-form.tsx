'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Loader2, CheckCircle2, Camera, ImagePlus, X,
  Droplets, Zap, Wind, Building2, Sofa, Cpu, SprayCan, Bug, Shield, MoreHorizontal,
} from 'lucide-react'
import { haptics } from '@/lib/native/haptics'
import { useNativeCamera } from '@/lib/native/use-camera'
import { downscaleImage } from '@/lib/downscale-image'

// Same limits the attachment route enforces (lib/maintenance/attachments.ts).
const MAX_PHOTOS = 5
const MAX_BYTES  = 5 * 1024 * 1024
const UPLOADABLE = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])

interface Photo { file: File; url: string }

const PICK_CLS = 'flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-4 text-sm font-semibold text-slate-600 transition-colors hover:border-slate-400 disabled:opacity-60'

/** Shrinks a phone photo to a JPEG well under the 5 MB limit. Keeps the
 *  original when the browser can't decode it but it is already uploadable. */
async function preparePhoto(file: File): Promise<File | string> {
  const blob = await downscaleImage(file)
  if (blob) {
    const name = (file.name.replace(/\.[^.]+$/, '') || 'photo') + '.jpg'
    return new File([blob], name, { type: 'image/jpeg' })
  }
  if (!UPLOADABLE.has(file.type)) return `${file.name}: please choose a JPG or PNG photo`
  if (file.size > MAX_BYTES) return `${file.name} is larger than 5 MB`
  return file
}

const CATEGORIES = [
  { value: 'plumbing',    label: 'Plumbing',     Icon: Droplets    },
  { value: 'electrical',  label: 'Electrical',   Icon: Zap         },
  { value: 'hvac',        label: 'HVAC / AC',    Icon: Wind        },
  { value: 'structural',  label: 'Structural',   Icon: Building2   },
  { value: 'furniture',   label: 'Furniture',    Icon: Sofa        },
  { value: 'appliance',   label: 'Appliance',    Icon: Cpu         },
  { value: 'cleaning',    label: 'Cleaning',     Icon: SprayCan    },
  { value: 'pest_control',label: 'Pest Control', Icon: Bug         },
  { value: 'security',    label: 'Security',     Icon: Shield      },
  { value: 'other',       label: 'Other',        Icon: MoreHorizontal },
]

const PRIORITIES = [
  { value: 'low',    label: 'Low',    desc: 'Minor inconvenience',     cls: 'border-slate-200 text-slate-600' },
  { value: 'medium', label: 'Medium', desc: 'Needs attention soon',    cls: 'border-blue-200 text-blue-600'   },
  { value: 'high',   label: 'High',   desc: 'Causing daily difficulty', cls: 'border-orange-200 text-orange-600' },
  { value: 'urgent', label: 'Urgent', desc: 'Safety or health risk',   cls: 'border-red-200 text-red-600'     },
]

export function NewMaintenanceForm({ color }: { color: string }) {
  const router = useRouter()

  const [category,    setCategory]    = useState('')
  const [priority,    setPriority]    = useState('medium')
  const [title,       setTitle]       = useState('')
  const [description, setDescription] = useState('')
  const [submitting,  setSubmitting]  = useState(false)
  const [error,       setError]       = useState('')
  const [done,        setDone]        = useState(false)
  const [photos,      setPhotos]      = useState<Photo[]>([])
  const [doneNote,    setDoneNote]    = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!category) { setError('Please select a category.'); return }
    if (!title.trim()) { setError('Please enter a title.'); return }

    setSubmitting(true)
    setError('')
    try {
      const res = await fetch('/api/occupant/maintenance', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ title: title.trim(), category, priority, description: description.trim() || null }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to submit request')

      // The request exists now; photos go up as its first attachment message.
      const requestId: string | undefined = data.request?.id
      let next = '/occupant-portal/maintenance'
      if (requestId && photos.length > 0) {
        const fd = new FormData()
        photos.forEach(p => fd.append('files', p.file))
        const up = await fetch(`/api/occupant/maintenance/${requestId}/messages`, { method: 'POST', body: fd })
        if (!up.ok) {
          const j = await up.json().catch(() => null) as any
          setDoneNote(`Your photos didn't upload${j?.error ? ` (${j.error})` : ''}. You can add them on the request page.`)
          next = `/occupant-portal/maintenance/${requestId}`
        }
      }
      haptics.success()
      setDone(true)
      setTimeout(() => router.push(next), next === '/occupant-portal/maintenance' ? 2000 : 4000)
    } catch (e: any) {
      setError(e.message)
      haptics.error()
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 py-14 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
          <CheckCircle2 className="h-7 w-7 text-emerald-600" />
        </div>
        <div>
          <p className="text-base font-semibold text-emerald-800">Request submitted!</p>
          <p className="mt-1 text-sm text-emerald-600">Our team will attend to it shortly. Redirecting…</p>
          {doneNote && <p className="mx-6 mt-3 text-sm text-amber-700">{doneNote}</p>}
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-5">

      {/* Category grid */}
      <div>
        <p className="mb-2.5 text-sm font-semibold text-slate-700">Category <span className="text-red-500">*</span></p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {CATEGORIES.map(c => {
            const selected = category === c.value
            return (
              <button
                key={c.value}
                type="button"
                onClick={() => setCategory(c.value)}
                className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition-all ${
                  selected
                    ? 'border-transparent shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
                style={selected ? { borderColor: color, backgroundColor: `${color}12` } : {}}
              >
                <c.Icon
                  className="h-5 w-5"
                  style={{ color: selected ? color : '#94a3b8' }}
                  strokeWidth={selected ? 2.5 : 1.8}
                />
                <span
                  className="text-[10px] font-semibold leading-tight"
                  style={{ color: selected ? color : '#64748b' }}
                >
                  {c.label}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Priority */}
      <div>
        <p className="mb-2.5 text-sm font-semibold text-slate-700">Priority</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PRIORITIES.map(p => {
            const selected = priority === p.value
            return (
              <button
                key={p.value}
                type="button"
                onClick={() => setPriority(p.value)}
                className={`rounded-xl border p-3 text-left transition-all ${
                  selected ? 'border-transparent shadow-sm' : 'border-slate-200 bg-white'
                }`}
                style={selected ? { borderColor: color, backgroundColor: `${color}12` } : {}}
              >
                <p className="text-xs font-bold" style={{ color: selected ? color : '#334155' }}>{p.label}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">{p.desc}</p>
              </button>
            )
          })}
        </div>
      </div>

      {/* Title */}
      <div>
        <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="title">
          Brief title <span className="text-red-500">*</span>
        </label>
        <input
          id="title"
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="e.g. Tap leaking in bathroom"
          maxLength={200}
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-slate-400"
        />
      </div>

      {/* Description */}
      <div>
        <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="desc">
          Details <span className="text-slate-400 font-normal">(optional)</span>
        </label>
        <textarea
          id="desc"
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Describe the issue in more detail so we can prepare…"
          rows={4}
          maxLength={1000}
          className="w-full resize-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-slate-400"
        />
        <p className="mt-1 text-right text-[10px] text-slate-400">{description.length}/1000</p>
      </div>

      <PhotoPicker photos={photos} setPhotos={setPhotos} setError={setError} disabled={submitting} />

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60"
        style={{ backgroundColor: color }}
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Submit request'}
      </button>
    </form>
  )
}

function PhotoPicker({
  photos, setPhotos, setError, disabled,
}: {
  photos:    Photo[]
  setPhotos: React.Dispatch<React.SetStateAction<Photo[]>>
  setError:  (s: string) => void
  disabled:  boolean
}) {
  const { isNative, takePhoto } = useNativeCamera()
  const [busy, setBusy] = useState(false)
  const urls = useRef<string[]>([])

  // Free the preview URLs when the form goes away.
  useEffect(() => () => urls.current.forEach(u => URL.revokeObjectURL(u)), [])

  async function add(files: File[]) {
    const room = MAX_PHOTOS - photos.length
    if (room <= 0) { setError(`You can add up to ${MAX_PHOTOS} photos.`); return }
    setBusy(true)
    const added: Photo[] = []
    for (const f of files.slice(0, room)) {
      const ready = await preparePhoto(f)
      if (typeof ready === 'string') { setError(ready); continue }
      const url = URL.createObjectURL(ready)
      urls.current.push(url)
      added.push({ file: ready, url })
    }
    if (files.length > room) setError(`You can add up to ${MAX_PHOTOS} photos.`)
    else if (added.length === files.length) setError('')
    setPhotos(prev => [...prev, ...added])
    setBusy(false)
  }

  async function snap() {
    const f = await takePhoto()   // native prompt: take a photo or choose from library
    if (f) await add([f])
  }

  function remove(i: number) {
    URL.revokeObjectURL(photos[i].url)
    setPhotos(prev => prev.filter((_, j) => j !== i))
  }

  const full = photos.length >= MAX_PHOTOS

  return (
    <div>
      <p className="mb-2.5 text-sm font-semibold text-slate-700">
        Photos <span className="font-normal text-slate-400">(optional, up to {MAX_PHOTOS})</span>
      </p>

      {photos.length > 0 && (
        <div className="mb-2 grid grid-cols-4 gap-2 sm:grid-cols-5">
          {photos.map((p, i) => (
            <div key={p.url} className="relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
              <img src={p.url} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => remove(i)}
                disabled={disabled}
                aria-label={`Remove photo ${i + 1}`}
                className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {!full && (isNative ? (
        <button
          type="button"
          onClick={snap}
          disabled={disabled || busy}
          className={PICK_CLS}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          {photos.length === 0 ? 'Add a photo of the issue' : 'Add another photo'}
        </button>
      ) : (
        // A real <label> tap opens the picker everywhere, including the iOS
        // app's WebView (Take Photo / Photo Library), with no scripted click.
        <label className={`${PICK_CLS} cursor-pointer ${disabled || busy ? 'pointer-events-none opacity-60' : ''}`}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          {photos.length === 0 ? 'Add a photo of the issue' : 'Add another photo'}
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            disabled={disabled || busy}
            onChange={e => {
              const files = Array.from(e.target.files ?? [])
              e.target.value = ''
              if (files.length) add(files)
            }}
          />
        </label>
      ))}
    </div>
  )
}
