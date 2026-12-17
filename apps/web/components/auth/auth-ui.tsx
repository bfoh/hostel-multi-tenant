import Link from 'next/link'
import { AlertCircle, CheckCircle2, ChevronLeft, Loader2 } from 'lucide-react'

import { BeddiloWordmark } from '@/components/brand/beddilo-logo'

/**
 * Shared presentation for every sign-in and account screen: login, signup,
 * forgot and reset password (app/(auth)) and invite, set password, verify
 * code and email confirm (app/auth). Design "Studio" from the homepage: a
 * white header with the logo, the slanted violet-to-peach band behind the
 * top of the page, and a white 24 px framed card that overlaps the band's
 * slanted edge, as the homepage search panel does. Styling only: each page
 * keeps its own form state, schema and API calls.
 *
 * Colour (DESIGN.md §6): Plum text and headings, violet only for actions
 * and links, peach only as a small accent with Plum on it. Fields use the
 * kit's .bd-input (16 px, so phones don't zoom) with a slightly stronger
 * hairline so each field's edge is easy to find on white.
 */

/* ── Class names for the pages' own controls ─────────────────────── */

export const authInputClass =
  'bd-input min-h-[48px] ring-bd-ink/25 hover:ring-bd-ink/40 ' +
  'aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-bd-danger'

export const authLabelClass = 'block text-[14px] font-semibold text-bd-ink'

export const authLinkClass =
  'bd-focus rounded font-semibold text-bd-violet underline decoration-bd-violet/30 underline-offset-4 ' +
  'transition-colors hover:text-bd-violet-700 hover:decoration-current'

export const authPrimaryButtonClass = 'bd-btn-primary bd-focus w-full'

export const authSecondaryButtonClass = 'bd-btn-secondary bd-focus w-full'

/** Show/hide toggle for <PasswordInput buttonClassName>: a 44 px target. */
export const authPasswordToggleClass =
  'bd-focus absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full ' +
  'text-bd-slate transition-colors hover:bg-bd-lilac hover:text-bd-ink'

/** aria props linking an input to its <FieldError>. */
export function fieldA11y(id: string, hasError: boolean) {
  return {
    'aria-invalid': hasError || undefined,
    'aria-describedby': hasError ? `${id}-error` : undefined,
  } as const
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={`${id}-error`} className="mt-2 flex items-start gap-1.5 text-[14px] leading-snug text-bd-danger">
      <AlertCircle className="mt-[2px] h-4 w-4 shrink-0" aria-hidden="true" />
      {message}
    </p>
  )
}

export function AuthAlert({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'success'
  children: React.ReactNode
}) {
  const error = tone === 'error'
  const Icon = error ? AlertCircle : CheckCircle2
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={`flex gap-3 rounded-2xl px-4 py-3.5 text-[14px] leading-relaxed ring-1 ring-inset ${
        error ? 'bg-bd-danger/[0.06] text-bd-danger ring-bd-danger/20' : 'bg-bd-success/[0.06] text-bd-success ring-bd-success/20'
      }`}
    >
      <Icon className="mt-[3px] h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/** Page heading inside the card. Aligns with its parent (left on forms,
 *  centred on the confirmation states). */
export function AuthHeading({ title, subtitle }: { title: string; subtitle?: React.ReactNode }) {
  return (
    <div>
      <h1 className="font-display text-[28px] font-bold leading-[1.08] tracking-[-0.03em] text-bd-ink sm:text-[32px]">
        {title}
      </h1>
      {subtitle && <p className="mt-2 text-[15px] leading-relaxed text-bd-slate sm:text-[16px]">{subtitle}</p>}
    </div>
  )
}

export function AuthDivider() {
  return (
    <div className="flex items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-bd-ink/10" />
      <span className="text-[13px] text-bd-slate">or</span>
      <span className="h-px flex-1 bg-bd-ink/10" />
    </div>
  )
}

/** Round icon badge for the confirmation and error states: Plum on a
 *  peach "pillow" (11:1), or the error red on a pale red tint. */
export function AuthStatusIcon({
  tone = 'default',
  children,
}: {
  tone?: 'default' | 'danger'
  children: React.ReactNode
}) {
  const styles = tone === 'danger' ? 'bg-bd-danger/10 text-bd-danger' : 'bg-bd-peach text-bd-ink'
  return (
    <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${styles}`}>
      {children}
    </div>
  )
}

/* ── Page shell ──────────────────────────────────────────────────── */

const CARD_CLASS =
  'bd-card p-6 shadow-[0_24px_48px_-20px_rgba(34,20,48,0.35),0_0_0_1px_rgba(34,20,48,0.06)] sm:p-10'

/**
 * The homepage band (decision 15), shortened so the form starts high on a
 * phone. A clean violet blend with no muddy violet→peach midtone: the peach
 * is a flat wedge riding the slanted edge, as on the homepage hero. The
 * card overlaps the slant on purpose (like the homepage search panel); the
 * band is decoration only (aria-hidden) and never holds text.
 */
function AuthBand({ tone }: { tone: 'brand' | 'quiet' }) {
  const shape = '[clip-path:polygon(0_0,100%_0,100%_72%,0_100%)]'
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[176px] sm:h-[320px]">
      <div
        className={`absolute inset-0 ${shape} ${
          tone === 'brand'
            ? 'bg-[linear-gradient(115deg,#4A2BBE_0%,#5A39DB_40%,#6240E3_68%,#7553EA_100%)]'
            : 'bg-bd-lilac'
        }`}
      />
      {tone === 'brand' && (
        <>
          {/* soft light from the top-right, violet only */}
          <div className={`absolute inset-0 ${shape} bg-[radial-gradient(60%_90%_at_85%_0%,rgba(255,255,255,0.14),transparent_70%)]`} />
          {/* peach wedge along the slanted edge, lower right */}
          <div className="absolute inset-0 bg-bd-peach [clip-path:polygon(58%_83.8%,100%_72%,100%_61%)]" />
        </>
      )}
    </div>
  )
}

/**
 * Whole page for every auth screen: header (identity on the left, optional
 * Home link on the right), the band, the card, a footer line.
 *
 * `identity` replaces the Beddilo logo (the tenant-branded login), and
 * `band="quiet"` swaps the violet band for lilac there, so a property's
 * own brand isn't dressed in Beddilo's colours.
 */
export function AuthShell({
  children,
  identity,
  homeLink = false,
  band = 'brand',
  footer,
  card = true,
}: {
  children: React.ReactNode
  identity?: React.ReactNode
  homeLink?: boolean
  band?: 'brand' | 'quiet'
  footer?: React.ReactNode
  /** false for content that shouldn't sit on a card (the loading spinner) */
  card?: boolean
}) {
  return (
    <div
      className="flex min-h-[100dvh] flex-col bg-white text-bd-ink antialiased selection:bg-bd-violet/20"
      style={{
        // Clears the notch/status bar and home indicator inside the native
        // app, where viewport-fit=cover (see app/layout.tsx) makes env()
        // non-zero; resolves to 0 in a regular browser.
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <header className="border-b border-bd-ink/10 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
          {identity ?? (
            homeLink ? (
              <Link href="/" aria-label="Beddilo home" className="bd-focus -m-1 rounded-md p-1 text-bd-plum">
                <BeddiloWordmark className="h-7 w-auto sm:h-8" title="" />
              </Link>
            ) : (
              <BeddiloWordmark className="h-7 w-auto text-bd-plum sm:h-8" title="Beddilo" />
            )
          )}
          {homeLink && (
            <Link
              href="/"
              className="bd-focus -mr-2 inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 text-[14px] font-semibold text-bd-slate transition-colors hover:bg-bd-lilac hover:text-bd-ink"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Home
            </Link>
          )}
        </div>
      </header>

      <main className="relative isolate flex flex-1 flex-col px-4 pb-10 pt-6 sm:px-6 sm:pb-16 sm:pt-12">
        <AuthBand tone={band} />
        <div className="mx-auto w-full max-w-[460px]">
          {card ? <div className={CARD_CLASS}>{children}</div> : children}
          {footer && <p className="mt-6 text-center text-[13px] text-bd-slate sm:mt-8">{footer}</p>}
        </div>
      </main>
    </div>
  )
}

/**
 * Auth screens outside app/(auth) — invite, set password, verify code,
 * email confirm — which run on tenant hosts before a session exists, so
 * they show the Beddilo logo (not a link) over the same card.
 */
export function AuthPage({ children }: { children: React.ReactNode }) {
  return <AuthShell>{children}</AuthShell>
}

/** Spinner for the same screens while a session is checked. */
export function AuthLoading({ label }: { label?: string }) {
  return (
    <AuthShell card={false}>
      <div className={`${CARD_CLASS} flex flex-col items-center gap-3 py-12 sm:py-14`} role="status">
        <Loader2 className="h-7 w-7 animate-spin text-bd-violet motion-reduce:animate-none" aria-hidden="true" />
        {label
          ? <p className="text-[15px] font-medium text-bd-slate">{label}</p>
          : <span className="sr-only">Loading</span>}
      </div>
    </AuthShell>
  )
}
