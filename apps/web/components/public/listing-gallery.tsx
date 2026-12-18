'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ChevronLeft, ChevronRight, Grid2x2, X } from 'lucide-react'
import { ListingPhoto } from '@/components/public/listing-photo'

/**
 * Property photos. On large screens with three or more photos: a mosaic
 * (one large photo and up to four smaller ones) where every photo, and the
 * "Show all photos" pill, opens a full-screen list of them all. Otherwise
 * (phones, or one or two photos): one swipeable strip (scroll-snap) with a
 * counter, previous/next buttons and arrow keys. Only the owner's own
 * uploads are ever passed in.
 */
export function ListingGallery({ photos, name }: { photos: string[]; name: string }) {
  const mosaic = photos.length >= 3
  return (
    <>
      <div className={mosaic ? 'lg:hidden' : ''}>
        <PhotoStrip photos={photos} name={name} />
      </div>
      {mosaic && <PhotoMosaic photos={photos} name={name} />}
    </>
  )
}

function PhotoMosaic({ photos, name }: { photos: string[]; name: string }) {
  const [open, setOpen] = useState(false)
  const [start, setStart] = useState(0)
  const count = photos.length
  const tiles = photos.slice(0, 5)
  // Grid spans for 3, 4 and 5+ photos: the first always takes the left half.
  const span = (i: number) => {
    if (i === 0) return 'col-span-2 row-span-2'
    if (tiles.length === 3) return 'col-span-2'
    if (tiles.length === 4 && i === 1) return 'col-span-2'
    return ''
  }
  const show = (i: number) => { setStart(i); setOpen(true) }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <section aria-label={`Photos of ${name}`} className="relative hidden lg:block">
        <ul className="grid h-[420px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-[20px] xl:h-[460px]">
          {tiles.map((src, i) => (
            <li key={`${src}-${i}`} className={`relative bg-bd-lilac ${span(i)}`}>
              <button
                type="button"
                onClick={() => show(i)}
                aria-label={`Open photo ${i + 1} of ${count}`}
                className="bd-focus group absolute inset-0 overflow-hidden focus-visible:z-10"
              >
                <ListingPhoto
                  src={src}
                  alt={`${name}, photo ${i + 1} of ${count}`}
                  name={name}
                  sizes={i === 0 ? '560px' : '280px'}
                  priority={i === 0}
                />
                <span className="absolute inset-0 bg-bd-plum/0 transition-colors duration-200 group-hover:bg-bd-plum/10 motion-reduce:transition-none" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => show(0)}
          className="bd-focus absolute bottom-4 right-4 inline-flex min-h-[40px] items-center gap-2 rounded-full bg-white px-4 text-[14px] font-semibold text-bd-ink shadow-[0_1px_2px_rgba(34,20,48,0.12)] ring-1 ring-inset ring-bd-ink/15 transition-colors hover:bg-bd-lilac"
        >
          <Grid2x2 className="h-4 w-4" aria-hidden="true" />
          Show all {count} photos
        </button>
      </section>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-white" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            const el = document.getElementById(`gallery-photo-${start}`)
            el?.scrollIntoView({ block: 'start' })
            ;(e.currentTarget as HTMLElement | null)?.focus()
          }}
          className="fixed inset-0 z-[60] flex flex-col bg-white text-bd-ink outline-none"
        >
          <div className="flex shrink-0 items-center justify-between gap-4 border-b border-bd-ink/10 px-4 py-3 sm:px-6">
            <DialogPrimitive.Title className="min-w-0 truncate font-display text-[18px] font-bold tracking-[-0.015em]">
              {name} <span className="font-sans text-[15px] font-medium text-bd-slate">· {count} photos</span>
            </DialogPrimitive.Title>
            <DialogPrimitive.Close className="bd-focus inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-bd-ink transition-colors hover:bg-bd-lilac" aria-label="Close photos">
              <X className="h-5 w-5" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto grid max-w-4xl gap-3 px-4 py-6 sm:px-6">
              {photos.map((src, i) => (
                <figure key={`${src}-all-${i}`} id={`gallery-photo-${i}`} className="relative aspect-[3/2] scroll-mt-4 overflow-hidden rounded-[16px] bg-bd-lilac">
                  <ListingPhoto src={src} alt={`${name}, photo ${i + 1} of ${count}`} name={name} sizes="(min-width: 960px) 896px, 100vw" />
                </figure>
              ))}
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function PhotoStrip({ photos, name }: { photos: string[]; name: string }) {
  const stripRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const count = photos.length

  useEffect(() => {
    const el = stripRef.current
    if (!el) return
    const onScroll = () => setIndex(Math.min(count - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth))))
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [count])

  function go(i: number) {
    const el = stripRef.current
    if (!el) return
    const n = (i + count) % count
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ left: n * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' })
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1) }
  }

  return (
    <section aria-roledescription="carousel" aria-label={`Photos of ${name}`}>
      <div className="relative overflow-hidden rounded-[20px] bg-bd-lilac">
        <div
          ref={stripRef}
          tabIndex={count > 1 ? 0 : undefined}
          onKeyDown={count > 1 ? onKeyDown : undefined}
          aria-label={count > 1 ? 'Photos — use the arrow keys to move between them' : undefined}
          className="bd-focus mp-no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-[20px]"
        >
          {photos.map((src, i) => (
            <div
              key={`${src}-${i}`}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              className="relative aspect-[4/3] w-full shrink-0 snap-center sm:aspect-[16/9] lg:aspect-[21/9]"
            >
              <ListingPhoto
                src={src}
                alt={`${name}, photo ${i + 1} of ${count}`}
                name={name}
                sizes="(min-width: 1152px) 1104px, 100vw"
                priority={i === 0}
              />
            </div>
          ))}
        </div>

        {count > 1 && (
          <>
            <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-bd-plum/80 px-3 py-1 text-[13px] font-semibold tabular-nums text-white">
              {index + 1} / {count}
            </span>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label="Previous photo"
              className="bd-focus absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-bd-ink shadow-[0_6px_16px_-6px_rgba(34,20,48,0.45)] transition-colors hover:bg-white hover:text-bd-violet sm:flex"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label="Next photo"
              className="bd-focus absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-bd-ink shadow-[0_6px_16px_-6px_rgba(34,20,48,0.45)] transition-colors hover:bg-white hover:text-bd-violet sm:flex"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

    </section>
  )
}
