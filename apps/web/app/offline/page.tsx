import type { Metadata } from 'next'
import { WifiOff } from 'lucide-react'
import { BeddiloWordmark } from '@/components/brand/beddilo-logo'

export const metadata: Metadata = { title: 'Offline' }

// public/sw.js serves this page from cache when a navigation fails, so it
// may load without any JS chunks or the site stylesheet: inline styles only,
// the logo and icon are inline SVG, and Retry is a plain link that reloads
// the URL the visitor was trying to reach. Same look as the homepage: the
// logo on white, the slanted violet-to-peach band, Plum text on white, a
// violet pill button.
export default function OfflinePage() {
  return (
    <div className="offline-page">
      <style>{`
        .offline-page { position: fixed; inset: 0; z-index: 50; overflow: auto; box-sizing: border-box; font-family: var(--font-sans), system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background: #FFFFFF; color: #221430; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 2rem 1.25rem; }
        .offline-page .band { position: absolute; inset: 64px 0 auto 0; height: 190px; z-index: -1; background: linear-gradient(115deg, #4A2BBE 0%, #5A39DB 40%, #6240E3 68%, #7553EA 100%); clip-path: polygon(0 0, 100% 0, 100% 72%, 0 100%); }
        .offline-page .wedge { position: absolute; inset: 64px 0 auto 0; height: 190px; z-index: -1; background: #FDC58A; clip-path: polygon(58% 83.8%, 100% 72%, 100% 61%); }
        .offline-page .logo { position: absolute; top: 18px; left: 20px; color: #221430; }
        .offline-page .logo svg { display: block; width: 112px; height: auto; }
        .offline-page .card { position: relative; width: 100%; max-width: 24rem; box-sizing: border-box; background: #FFFFFF; border-radius: 24px; padding: 2rem 1.5rem; box-shadow: 0 24px 48px -20px rgba(34,20,48,0.35), 0 0 0 1px rgba(34,20,48,0.06); }
        .offline-page .icon { display: grid; place-items: center; width: 56px; height: 56px; margin: 0 auto 1.25rem; border-radius: 999px; background: #F7F5FB; color: #6240E3; }
        .offline-page h1 { color: #221430; font-family: var(--font-display), var(--font-sans), system-ui, sans-serif; font-size: 1.75rem; line-height: 1.1; letter-spacing: -0.03em; font-weight: 700; margin: 0 0 0.5rem; }
        .offline-page p { color: #5B5266; font-size: 1rem; line-height: 1.5; margin: 0 0 1.5rem; }
        .offline-page a { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; min-width: 8rem; box-sizing: border-box; background: #6240E3; color: #FFFFFF; border-radius: 999px; padding: 0 1.75rem; font-size: 0.9375rem; font-weight: 600; text-decoration: none; transition: background-color 150ms; }
        .offline-page a:hover { background: #4F2FC6; }
        .offline-page a:focus-visible { outline: 2px solid #6240E3; outline-offset: 3px; }
        @media (min-width: 640px) { .offline-page .band, .offline-page .wedge { height: 280px; } .offline-page .logo { top: 16px; left: 32px; } .offline-page .logo svg { width: 128px; } .offline-page .card { padding: 2.5rem 2rem; } }
        @media (prefers-reduced-motion: reduce) { .offline-page a { transition: none; } }
      `}</style>
      <div className="band" aria-hidden="true" />
      <div className="wedge" aria-hidden="true" />
      <div className="logo"><BeddiloWordmark /></div>
      <div className="card">
        <div className="icon" aria-hidden="true"><WifiOff width={26} height={26} strokeWidth={1.8} /></div>
        <h1>You&apos;re offline</h1>
        <p>Check your internet connection, then try again.</p>
        <a href="">Try again</a>
      </div>
    </div>
  )
}
