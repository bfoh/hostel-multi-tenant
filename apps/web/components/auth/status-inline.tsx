import { ChevronLeft } from 'lucide-react'
import { BeddiloMark, BeddiloWordmark } from '@/components/brand/beddilo-logo'

/**
 * The status-page template (components/auth/auth-ui.tsx, StatusPage) for
 * the two pages that may render with NO site stylesheet or fonts:
 *   - app/offline (served from the service-worker cache)
 *   - app/global-error (replaces the root layout when it fails)
 * Same geometry as StatusPage: 56/64 px white header with the logo on the
 * left, the slanted violet band under it, one 460 px card at the same
 * position, a footer line, and a Lilac Mist canvas below the band. Inline
 * CSS only, scoped under .sp-.
 */
export const STATUS_INLINE_CSS = `
  .sp-root { position: relative; min-height: 100vh; min-height: 100dvh; box-sizing: border-box; display: flex; flex-direction: column; margin: 0;
    background: #F7F5FB; color: #221430; font-family: var(--font-sans), Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    -webkit-font-smoothing: antialiased; padding-top: env(safe-area-inset-top); padding-bottom: env(safe-area-inset-bottom); }
  .sp-root *, .sp-root *::before, .sp-root *::after { box-sizing: border-box; }
  .sp-header { background: #FFFFFF; border-bottom: 1px solid rgba(34,20,48,0.10); }
  .sp-header-in { max-width: 72rem; margin: 0 auto; height: 56px; padding: 0 16px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
  .sp-logo { color: #221430; display: block; }
  .sp-logo svg { display: block; height: 28px; width: auto; }
  .sp-home { display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; margin-right: -8px; border-radius: 999px; color: #5B5266; font-size: 14px; font-weight: 600; text-decoration: none; }
  .sp-home:hover { background: #F7F5FB; color: #221430; }
  .sp-main { position: relative; isolation: isolate; flex: 1; display: flex; flex-direction: column; padding: 24px 16px 40px; }
  .sp-band, .sp-wedge { position: absolute; left: 0; right: 0; top: 0; height: 176px; z-index: -1; pointer-events: none; }
  .sp-band { background: linear-gradient(115deg, #4A2BBE 0%, #5A39DB 40%, #6240E3 68%, #7553EA 100%); clip-path: polygon(0 0, 100% 0, 100% 72%, 0 100%); }
  .sp-wedge { display: none; background: #FDC58A; clip-path: polygon(58% 83.8%, 100% 72%, 100% 61%); }
  .sp-wrap { width: 100%; max-width: 460px; margin: 0 auto; }
  .sp-card { background: #FFFFFF; border-radius: 24px; padding: 24px; text-align: left; box-shadow: 0 24px 48px -20px rgba(34,20,48,0.35), 0 0 0 1px rgba(34,20,48,0.06); }
  .sp-icon { display: flex; align-items: center; justify-content: center; width: 56px; height: 56px; margin: 0; border-radius: 999px; background: #EFEAFD; color: #4A2BBE; }
  .sp-icon.is-danger { background: rgba(184,28,28,0.10); color: #B81C1C; }
  .sp-card h1 { margin: 20px 0 0; color: #221430; font-family: var(--font-display), var(--font-sans), system-ui, sans-serif; font-size: 26px; line-height: 1.1; letter-spacing: -0.03em; font-weight: 700; text-wrap: balance; }
  .sp-body { margin: 12px 0 0; color: #5B5266; font-size: 15px; line-height: 1.6; text-wrap: pretty; }
  .sp-actions { margin-top: 24px; display: flex; flex-direction: column; align-items: center; gap: 8px; }
  .sp-btn { display: inline-flex; width: 100%; align-items: center; justify-content: center; min-height: 48px; padding: 0 24px; border: 0; border-radius: 999px; background: #6240E3; color: #FFFFFF; font: inherit; font-size: 15px; font-weight: 600; text-decoration: none; cursor: pointer; transition: background-color 150ms; }
  .sp-btn:hover { background: #4F2FC6; }
  .sp-link { display: inline-flex; align-items: center; min-height: 44px; color: #6240E3; font-size: 15px; font-weight: 600; text-decoration: underline; text-decoration-color: rgba(98,64,227,0.3); text-underline-offset: 4px; }
  .sp-link:hover { text-decoration-color: currentColor; }
  .sp-btn:focus-visible, .sp-link:focus-visible, .sp-home:focus-visible { outline: 2px solid #6240E3; outline-offset: 3px; }
  .sp-note { margin: 24px 0 0; padding-top: 20px; border-top: 1px solid rgba(34,20,48,0.08); color: #5B5266; font-size: 14px; line-height: 1.6; }
  .sp-note code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; }
  .sp-foot { margin: 24px 0 0; text-align: center; color: #5B5266; font-size: 13px; }
  @media (min-width: 640px) {
    .sp-header-in { height: 64px; padding: 0 24px; }
    .sp-logo svg { height: 32px; }
    .sp-main { padding: 48px 24px 64px; }
    .sp-band, .sp-wedge { height: 320px; }
    .sp-wedge { display: block; }
    .sp-card { padding: 40px; }
    .sp-card h1 { font-size: 30px; }
    .sp-body { font-size: 16px; }
    .sp-foot { margin-top: 32px; }
  }
  @media (prefers-reduced-motion: reduce) { .sp-btn { transition: none; } }

  /* Signed-in owners: the teal owner frame, one way out (no header links). */
  .sp-logo-app { display: none; align-items: center; gap: 8px; color: #1C1B18; font-family: var(--font-display), var(--font-sans), system-ui, sans-serif; font-size: 17px; font-weight: 700; letter-spacing: -0.02em; }
  .sp-logo-app svg { width: 28px; height: 28px; }
  .sp-app { background: #F7F6F3; color: #1C1B18; }
  .sp-app .sp-header { border-bottom-color: #E4E1DA; }
  .sp-app .sp-logo, .sp-app .sp-home, .sp-app .sp-wedge { display: none; }
  .sp-app .sp-logo-app { display: inline-flex; min-height: 44px; }
  .sp-app .sp-band { background: linear-gradient(115deg, #0F2C32 0%, #173B42 55%, #1F4A52 100%); }
  .sp-app .sp-card { border-radius: 12px; box-shadow: 0 24px 48px -24px rgba(28,27,24,0.35), 0 0 0 1px #E4E1DA; }
  .sp-app .sp-icon { background: #E3EDEE; color: #173B42; }
  .sp-app .sp-card h1 { color: #1C1B18; }
  .sp-app .sp-body, .sp-app .sp-note, .sp-app .sp-foot { color: #5F5B53; }
  .sp-app .sp-btn { background: #173B42; border-radius: 8px; }
  .sp-app .sp-btn:hover { background: #0F2C32; }
  .sp-app .sp-btn:focus-visible { outline-color: #173B42; }
`

// Runs before paint, with or without the app's JS: a Supabase session
// cookie means a signed-in owner, so switch to the teal owner frame.
// Presentation only; nothing is read beyond the cookie's name.
const APP_WHEN_SIGNED_IN = "if(/(?:^|; )sb-[^=]+-auth-token(?:\\.\\d+)?=/.test(document.cookie))document.currentScript.parentElement.classList.add('sp-app')"

export function InlineStatusShell({
  icon,
  danger,
  title,
  body,
  actions,
  note,
  appWhenSignedIn = false,
}: {
  icon: React.ReactNode
  danger?: boolean
  title: string
  body: React.ReactNode
  actions: React.ReactNode
  note?: React.ReactNode
  /** Show signed-in owners the teal owner frame with no header links */
  appWhenSignedIn?: boolean
}) {
  return (
    <div className="sp-root" suppressHydrationWarning>
      {appWhenSignedIn && <script dangerouslySetInnerHTML={{ __html: APP_WHEN_SIGNED_IN }} />}
      <style>{STATUS_INLINE_CSS}</style>
      <header className="sp-header">
        <div className="sp-header-in">
          {/* Plain <a>: the router may be what failed */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="sp-logo" aria-label="Beddilo home">
            <BeddiloWordmark title="" />
          </a>
          <span className="sp-logo-app">
            <BeddiloMark tone="ink" variant="small" title="" />
            Beddilo
          </span>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="sp-home"><ChevronLeft aria-hidden="true" style={{ width: 16, height: 16, marginRight: 4 }} />Home</a>
        </div>
      </header>
      <main className="sp-main">
        <div className="sp-band" aria-hidden="true" />
        <div className="sp-wedge" aria-hidden="true" />
        <div className="sp-wrap">
          <div className="sp-card">
            <div className={danger ? 'sp-icon is-danger' : 'sp-icon'} aria-hidden="true">{icon}</div>
            <h1>{title}</h1>
            <p className="sp-body">{body}</p>
            <div className="sp-actions">{actions}</div>
            {note && <p className="sp-note">{note}</p>}
          </div>
          <p className="sp-foot">© {new Date().getFullYear()} Beddilo</p>
        </div>
      </main>
    </div>
  )
}
