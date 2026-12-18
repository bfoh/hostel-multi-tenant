'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Camera, ImagePlus, Loader2, X } from 'lucide-react'
import { haptics } from '@/lib/native/haptics'
import { useNativeCamera } from '@/lib/native/use-camera'
import { downscaleImage } from '@/lib/downscale-image'
import { cn } from '@/lib/utils'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'
import { PriorityIcon } from '@/components/ui/badge'
import { StickyActionBar } from '@/components/ui/mobile-nav'
import { toast } from '@/components/ui/toaster'
import { MAINTENANCE_CATEGORIES } from '@/app/(occupant-portal)/occupant-portal/maintenance/_lib/categories'

// Same limits the attachment route enforces (lib/maintenance/attachments.ts).
const MAX_PHOTOS = 5
const MAX_BYTES  = 5 * 1024 * 1024
const UPLOADABLE = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])

interface Photo { file: File; url: string }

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

// Each level has its own tint as well as its own mark (1, 2, 3 bars, then a
// triangle), so they can't be confused at a glance.
const PRIORITIES = [
  { value: 'low',    label: 'Low',    when: 'No rush',         desc: 'A loose hinge, a dim bulb.',                 tint: 'bg-surface-sunken text-text-secondary', word: 'text-text-primary' },
  { value: 'medium', label: 'Normal', when: 'In a day or two', desc: 'A slow drain, one socket out.',              tint: 'bg-info-subtle text-info',              word: 'text-text-primary' },
  { value: 'high',   label: 'High',   when: 'Today',           desc: 'No hot water, toilet won’t flush.',          tint: 'bg-warning-subtle text-warning',        word: 'text-warning' },
  { value: 'urgent', label: 'Urgent', when: 'Right now',       desc: 'No water, sparks, flooding, door won’t lock.', tint: 'bg-danger-subtle text-danger',          word: 'text-danger' },
]

const CATEGORY_ERROR = 'Please select a category.'
const TITLE_ERROR    = 'Please enter a title.'

/** Chip and segment styles built on native radios: keyboard and screen-reader
 *  support come for free, the look follows the property colour. */
const chip = cn(
  'relative inline-flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-full border border-border-strong bg-surface px-3.5 text-sm font-medium text-text-secondary transition-colors duration-fast',
  'hover:border-border-input hover:text-text-primary',
  'has-[:checked]:border-prop has-[:checked]:bg-prop-soft has-[:checked]:text-prop-text',
  'focus-ring-within-prop',
  '[&_svg]:size-4 [&_svg]:shrink-0',
)
const levelCard = cn(
  'relative flex min-h-16 cursor-pointer select-none flex-col justify-center gap-0.5 rounded-lg border border-border-strong bg-surface px-3 py-2.5 transition-colors duration-fast',
  'hover:border-border-input',
  'has-[:checked]:border-prop has-[:checked]:bg-prop-soft has-[:checked]:shadow-[inset_0_0_0_2px_rgb(var(--prop))]',
  'focus-ring-within-prop',
)

/** 2 px solid focus ring in the property colour (1 px border + 1 px shadow),
 *  instead of the kit's soft 3 px halo, which is too faint on white. */
const PORTAL_FOCUS = 'focus:border-[rgb(var(--prop-text))] focus:ring-0 focus:shadow-[0_0_0_2px_rgb(var(--prop-text))] aria-[invalid=true]:focus:border-danger aria-[invalid=true]:focus:shadow-[0_0_0_2px_hsl(var(--color-danger))]'

export function NewMaintenanceForm(_props: { color: string }) {
  const router = useRouter()
  const titleRef = useRef<HTMLInputElement>(null)

  const [category,    setCategory]    = useState('')
  // Normal is preselected: 'medium' is the value the API saves by default.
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
    if (!category) {
      setError(CATEGORY_ERROR)
      document.getElementById('category-group')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    if (!title.trim()) { setError(TITLE_ERROR); titleRef.current?.focus(); return }

    setSubmitting(true)
    setError('')
    try {
      const res = await fetch('/api/occupant/maintenance', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ title: title.trim(), category, priority: priority || undefined, description: description.trim() || null }),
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
      toast.error('Couldn’t send your request', e.message)
      haptics.error()
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-lg border border-border bg-surface px-6 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-success-subtle text-success">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </span>
        <div className="max-w-sm space-y-1">
          <p className="text-[17px] font-semibold text-text-primary">Request sent</p>
          <p className="text-sm text-text-secondary">The team has been told and will be in touch here. Taking you back to your requests…</p>
        </div>
        {doneNote && <Alert tone="warning" className="mt-2 text-left">{doneNote}</Alert>}
      </div>
    )
  }

  const categoryError = error === CATEGORY_ERROR ? error : undefined
  const titleError    = error === TITLE_ERROR ? error : undefined
  const otherError    = error && !categoryError && !titleError ? error : undefined
  
  return (
    <form onSubmit={submit} noValidate data-report-form="" className="space-y-7 pb-4 lg:pb-0">
      {/* The tab bar is hidden here; the Send bar (72 px + safe area) takes
          its place, so keep focused fields 16 px clear of it (WCAG 2.4.11). */}
      <style>{`@media (max-width:1023.98px){html:has([data-report-form]){scroll-padding-bottom:calc(73px + env(safe-area-inset-bottom) + 24px);scroll-behavior:auto}}`}</style>

      <p className="-mb-3 text-[13px] text-text-tertiary">Everything is needed unless it says (optional).</p>

      {/* What kind of problem */}
      <fieldset id="category-group" aria-describedby={categoryError ? 'category-error' : undefined}>
        <legend className="mb-3 text-sm font-medium text-text-primary">What needs fixing?</legend>
        <div className="flex flex-wrap gap-2">
          {MAINTENANCE_CATEGORIES.map(c => (
            <label key={c.value} className={chip}>
              <input
                type="radio"
                name="category"
                value={c.value}
                checked={category === c.value}
                onChange={() => { setCategory(c.value); if (error === CATEGORY_ERROR) setError('') }}
                className="sr-only"
              />
              <c.Icon aria-hidden="true" strokeWidth={1.75} />
              {c.label}
            </label>
          ))}
        </div>
        {categoryError && (
          <p id="category-error" className="mt-2 text-[13px] font-medium text-danger">Choose the kind of problem.</p>
        )}
      </fieldset>

      <Field htmlFor="title" label="Short title" required error={titleError ? 'Give the problem a short title.' : undefined} help="A few words, like what you’d say to reception.">
        <Input
          ref={titleRef}
          id="title"
          type="text"
          value={title}
          onChange={e => { setTitle(e.target.value); if (error === TITLE_ERROR) setError('') }}
          placeholder="e.g. Tap leaking in bathroom"
          maxLength={200}
          autoComplete="off"
          className={PORTAL_FOCUS}
        />
      </Field>

      <Field
        htmlFor="desc"
        label="Details"
        optional
        labelAction={<span className="num text-xs text-text-tertiary">{description.length}/1000</span>}
      >
        <Textarea
          id="desc"
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Where exactly is it, and when did it start?"
          rows={4}
          autoGrow
          maxLength={1000}
          className={cn('resize-none', PORTAL_FOCUS)}
        />
      </Field>

      <PhotoPicker photos={photos} setPhotos={setPhotos} setError={setError} disabled={submitting} />

      {/* Urgency */}
      <fieldset>
        <legend className="mb-3 text-sm font-medium text-text-primary">How urgent is it?</legend>
        <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
          {PRIORITIES.map(p => (
            <label key={p.value} className={levelCard}>
              <input
                type="radio"
                name="priority"
                value={p.value}
                checked={priority === p.value}
                onChange={() => setPriority(p.value)}
                className="sr-only"
              />
              <span className="flex items-center gap-2.5">
                <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-md', p.tint)}>
                  <PriorityIcon level={p.value} className="scale-125" />
                </span>
                <span className="min-w-0 leading-5">
                  <span className={cn('block text-[15px] font-medium', p.word)}>{p.label}</span>
                  <span className="block text-[13px] text-text-secondary">{p.when}</span>
                </span>
              </span>
              <span className="mt-1 text-[13px] leading-[18px] text-text-tertiary [text-wrap:pretty]">{p.desc}</span>
            </label>
          ))}
        </div>
        <p aria-live="polite" className="mt-2 text-[13px] font-medium text-danger empty:hidden">
          {priority === 'urgent' ? 'If anyone could get hurt, call reception as well.' : ''}
        </p>
      </fieldset>

      {otherError && <Alert tone="danger" role="alert">{otherError}</Alert>}

      <StickyActionBar>
        <button type="submit" disabled={submitting} aria-busy={submitting || undefined} className="prop-btn prop-ring w-full lg:w-auto lg:min-w-48">
          {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {submitting ? 'Sending…' : 'Send request'}
        </button>
      </StickyActionBar>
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
  const tile = cn(
    'flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border-strong bg-surface text-[13px] font-medium text-text-secondary transition-colors duration-fast',
    'hover:border-prop hover:text-prop-text',
    (disabled || busy) && 'pointer-events-none opacity-60',
  )
  const tileBody = (
    <>
      {busy
        ? <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        : isNative ? <Camera className="size-5" aria-hidden="true" /> : <ImagePlus className="size-5" aria-hidden="true" />}
      {photos.length === 0 ? 'Add photo' : 'Add more'}
    </>
  )

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-text-primary">
          Photos <span className="font-normal text-text-tertiary">(optional)</span>
        </p>
        <span className="num text-xs text-text-tertiary">{photos.length}/{MAX_PHOTOS}</span>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((p, i) => (
          <div key={p.url} className="relative aspect-square overflow-hidden rounded-lg border border-border bg-surface-sunken">
            {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
            <img src={p.url} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => remove(i)}
              disabled={disabled}
              aria-label={`Remove photo ${i + 1}`}
              className="absolute right-0 top-0 flex size-11 items-start justify-end p-1.5"
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-black/60 text-white">
                <X className="size-3.5" aria-hidden="true" />
              </span>
            </button>
          </div>
        ))}

        {!full && (isNative ? (
          <button type="button" onClick={snap} disabled={disabled || busy} className={tile}>
            {tileBody}
          </button>
        ) : (
          // A real <label> tap opens the picker everywhere, including the iOS
          // app's WebView (Take Photo / Photo Library), with no scripted click.
          <label className={cn(tile, 'cursor-pointer focus-ring-within-prop')}>
            {tileBody}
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
      {photos.length === 0 && (
        <p className="mt-2 text-[13px] text-text-tertiary">A photo helps the team bring the right tools first time.</p>
      )}
    </div>
  )
}
