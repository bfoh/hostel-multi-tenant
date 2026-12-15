'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { ImageOff } from 'lucide-react'
import { listingInitials } from '@/lib/listing-display'

/** Owner uploads live in Supabase Storage's public buckets, which
 *  next.config.ts allows the image optimiser to fetch. Anything else (an
 *  old URL on another host) is shown as-is rather than failing the render. */
export function isOptimisableUpload(src: string): boolean {
  try {
    const u = new URL(src)
    return u.protocol === 'https:' && u.hostname.endsWith('.supabase.co') && u.pathname.startsWith('/storage/v1/object/public/')
  } catch {
    return false
  }
}

/**
 * Listing photo with a fallback. Only ever shows the property's own
 * uploaded photo (see DirectoryListing.hero_image_url) — never a stock
 * image. Callers that know there is no photo render <NoPhotoTile> in a
 * compact slot instead; this component's own fallback only covers a photo
 * URL that fails to load, so the box it already occupies isn't left blank.
 */
export function ListingPhoto({
  src,
  alt,
  name,
  className = '',
  sizes,
  priority = false,
}: {
  src: string
  alt: string
  /** Property name, for the initials shown if the photo fails to load. */
  name: string
  className?: string
  sizes?: string
  /** Load early with high priority: only for photos in the first screen
   *  (they decide the page's Largest Contentful Paint). */
  priority?: boolean
}) {
  const [failed, setFailed] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)

  // A server-rendered <img> can finish failing before hydration attaches
  // onError, so also check its state once mounted.
  useEffect(() => {
    const img = imgRef.current
    if (img && img.complete && img.naturalWidth === 0) setFailed(true)
  }, [src])

  if (failed) {
    return (
      <div className={`flex h-full w-full flex-col items-center justify-center gap-1.5 bg-bd-lilac-200 ${className}`}>
        <span className="font-display text-[22px] font-bold text-bd-violet/45" aria-hidden="true">{listingInitials(name)}</span>
        <span className="flex items-center gap-1 text-[12px] font-medium text-bd-slate">
          <ImageOff className="h-3.5 w-3.5" aria-hidden="true" /> Photo unavailable
        </span>
      </div>
    )
  }

  const imgClass = `h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none ${className}`

  // Owner photos are often full-size phone shots or PNG screenshots (one
  // live cover was 2.5 MB). next/image resizes them per screen and serves
  // AVIF/WebP; the parent box must be positioned (it fills it).
  if (isOptimisableUpload(src)) {
    return (
      <Image
        ref={imgRef}
        src={src}
        alt={alt}
        fill
        sizes={sizes ?? '100vw'}
        quality={70}
        // Next 16 deprecates `priority`; its docs prefer these two.
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        onError={() => setFailed(true)}
        className={imgClass}
      />
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      onError={() => setFailed(true)}
      className={`absolute inset-0 ${imgClass}`}
    />
  )
}
