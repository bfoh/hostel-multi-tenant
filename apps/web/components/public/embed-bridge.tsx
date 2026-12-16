'use client'

import { useEffect, useRef } from 'react'

/**
 * Messages from the booking page to the booking widget (public/widget.js)
 * on the owner's website. Every message carries source 'beddilo-widget';
 * the widget only accepts them from the frame it created.
 */
export type WidgetMessage =
  | { type: 'height'; height: number }
  | { type: 'top' }
  | { type: 'pay'; url: string }

export function postToWidget(msg: WidgetMessage) {
  if (typeof window === 'undefined' || window.parent === window) return
  window.parent.postMessage({ source: 'beddilo-widget', ...msg }, '*')
}

/**
 * The booking widget's content. Keeps the widget's frame exactly as tall as
 * this content (not the window, which is never shorter than the frame), so
 * the frame never scrolls inside and leaves no empty space.
 */
export function EmbedRoot({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let last = 0
    const send = () => {
      const height = Math.ceil(el.getBoundingClientRect().height)
      if (height > 0 && height !== last) {
        last = height
        postToWidget({ type: 'height', height })
      }
    }
    send()
    const ro = new ResizeObserver(send)
    ro.observe(el)
    window.addEventListener('load', send)
    return () => { ro.disconnect(); window.removeEventListener('load', send) }
  }, [])
  return <div ref={ref} className={className}>{children}</div>
}
