'use client'

import * as React from 'react'
import * as AvatarPrimitive from '@radix-ui/react-avatar'
import { cn, initials } from '@/lib/utils'

/**
 * Avatar — photo with an initials fallback on a neutral tint.
 *   <Avatar name="Kwame Asante" src={url} size="md" />
 * Sizes: xs 20 · sm 24 · md 32 · lg 40 · xl 56.
 */
const sizes = {
  xs: 'size-6 text-xs tracking-tight',
  sm: 'size-7 text-xs tracking-tight',
  md: 'size-8 text-xs',
  lg: 'size-10 text-sm',
  xl: 'size-14 text-lg',
}

export function Avatar({
  name,
  src,
  size = 'md',
  className,
}: {
  name: string
  src?: string | null
  size?: keyof typeof sizes
  className?: string
}) {
  return (
    <AvatarPrimitive.Root
      className={cn('relative inline-flex shrink-0 overflow-hidden rounded-full bg-surface-sunken align-middle', sizes[size], className)}
    >
      {src && <AvatarPrimitive.Image src={src} alt="" className="size-full object-cover" />}
      <AvatarPrimitive.Fallback
        delayMs={src ? 400 : undefined}
        className="flex size-full items-center justify-center font-semibold uppercase text-text-secondary"
        aria-hidden="true"
      >
        {initials(name || '?') || '?'}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  )
}
