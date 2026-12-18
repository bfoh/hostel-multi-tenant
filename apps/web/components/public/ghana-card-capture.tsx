'use client'

import { useRef, useState } from 'react'
import { Camera, Check, X, Loader2 } from 'lucide-react'

interface Props {
  label: string
  onCapture: (file: File, previewUrl: string) => void
  onClear: () => void
  previewUrl: string | null
}

const MAX_DIM = 1600
const QUALITY = 0.82

async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file
  if (file.size < 800 * 1024) return file // skip if already small

  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) return file

  const scale = Math.min(1, MAX_DIM / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return file
  ctx.drawImage(bitmap, 0, 0, w, h)

  return new Promise<File>((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return resolve(file)
        resolve(new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }))
      },
      'image/jpeg',
      QUALITY,
    )
  })
}

export function GhanaCardCapture({ label, onCapture, onClear, previewUrl }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function handleFile(file: File) {
    setBusy(true)
    try {
      const compressed = await compressImage(file)
      const url = URL.createObjectURL(compressed)
      onCapture(compressed, url)
    } finally {
      setBusy(false)
    }
  }

  if (previewUrl) {
    return (
      <div className="relative overflow-hidden rounded-2xl bg-bd-lilac ring-1 ring-bd-ink/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={previewUrl} alt={`Ghana Card, ${label.toLowerCase()}`} className="block h-48 w-full object-cover" />
        <button
          type="button"
          onClick={() => {
            URL.revokeObjectURL(previewUrl)
            onClear()
            if (inputRef.current) inputRef.current.value = ''
          }}
          className="bd-focus absolute right-2 top-2 inline-flex h-11 items-center gap-1.5 rounded-full bg-bd-ink/80 px-3.5 text-[14px] font-semibold text-white backdrop-blur hover:bg-bd-ink"
          aria-label={`Retake the ${label.toLowerCase()}`}
        >
          <X className="h-4 w-4" aria-hidden="true" />
          Retake
        </button>
        <div className="absolute bottom-2 left-2 inline-flex h-7 items-center gap-1.5 rounded-full bg-white px-3 text-[13px] font-semibold text-bd-ink">
          <Check className="h-3.5 w-3.5 text-bd-success" aria-hidden="true" />
          {label}
        </div>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      disabled={busy}
      className="prop-ring flex h-48 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-bd-ink/20 bg-white text-bd-ink transition-colors hover:border-prop hover:bg-prop-soft disabled:opacity-50"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-prop-soft text-prop-text" aria-hidden="true">
        {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6" />}
      </span>
      <span className="text-[15px] font-semibold">{busy ? 'Processing…' : `Take a photo of the ${label.toLowerCase()}`}</span>
      <span className="text-[13px] text-bd-slate">Use your camera or upload a photo</span>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleFile(f)
        }}
      />
    </button>
  )
}
