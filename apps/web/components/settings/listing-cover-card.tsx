'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ImagePlus, Loader2 } from 'lucide-react'
import { downscaleImage } from '@/lib/downscale-image'
import { buttonVariants } from '@/components/ui/button'
import { FormSection } from '@/components/ui/form-layout'
import { cn } from '@/lib/utils'
import { SettingsCard } from './settings-card'

/**
 * Cover photo for the public listing (tenants.hero_image_url): the photo
 * marketplace cards and the listing gallery lead with. Owners and managers
 * upload or replace it here; the file is resized in the browser first, so
 * a phone photo uploads quickly and stays under the bucket's 5 MB limit.
 */
export function ListingCoverCard({ initialUrl, propertyName }: { initialUrl: string | null; propertyName: string }) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState(initialUrl)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  async function onPick(file: File | undefined) {
    if (!file) return
    setError(''); setSaved(false)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Use a JPEG, PNG or WebP photo. On iPhone, choose "Most Compatible" in Camera settings or share the photo as JPEG.')
      return
    }
    setBusy(true)
    try {
      const resized = await downscaleImage(file)
      if (!resized) throw new Error('This photo could not be read. Try a JPEG, PNG or WebP photo.')
      const body = new FormData()
      body.append('photo', resized, 'cover.jpg')
      const res = await fetch('/api/settings/listing/cover', { method: 'POST', body })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Upload failed. Please try again.')
      setUrl(data.hero_image_url)
      setSaved(true)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed. Please try again.')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <SettingsCard hint="JPEG, PNG or WebP. Large photos are resized for you.">
      <FormSection
        layout="split"
        title="Cover photo"
        description="The first photo guests see on the marketplace and at the top of your listing. A landscape photo of the building or your best room works well."
      >
        <div className="aspect-[3/2] w-full max-w-md overflow-hidden rounded-md border border-border bg-surface-raised">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={`Cover photo of ${propertyName}`} className="size-full object-cover" />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-1.5 text-center text-sm text-text-secondary">
              <ImagePlus className="size-6" aria-hidden="true" />
              No cover photo yet
            </div>
          )}
        </div>

        <div>
          <label
            aria-disabled={busy}
            className={cn(
              buttonVariants({ variant: url ? 'secondary' : 'primary', size: 'md' }),
              'cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-text',
              busy && 'pointer-events-none opacity-60',
            )}
          >
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => onPick(e.target.files?.[0])}
              disabled={busy}
            />
            {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
            {busy ? 'Uploading…' : url ? 'Replace cover photo' : 'Upload cover photo'}
          </label>
        </div>

        <p aria-live="polite" className="text-[13px] empty:hidden">
          {error && <span className="text-danger">{error}</span>}
          {saved && !error && <span className="text-success">Cover photo updated. It shows on your listing now.</span>}
        </p>
      </FormSection>
    </SettingsCard>
  )
}
