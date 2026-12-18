import Link from 'next/link'
import { AlertCircle, CheckCircle2, ChevronLeft, Loader2 } from 'lucide-react'

import { BeddiloMark, BeddiloWordmark } from '@/components/brand/beddilo-logo'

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

/** Field edge is ≥3:1 on white (WCAG 1.4.11): bd-ink at 55% ≈ #918A97. */
export const authInputClass =
  'bd-input min-h-[48px] ring-bd-ink/55 hover:ring-bd-ink/75 ' +
  'aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-bd-danger'

export const authLabelClass = 'block text-[14px] font-semibold text-bd-ink'

/** Text-link look with no tap pad: pair with `inline-flex min-h-11 items-center`
 *  where the link can take its own 44 px box (it then never overlaps a field). */
export const authLinkBaseClass =
  'bd-focus relative rounded font-semibold text-bd-violet underline decoration-bd-violet/30 underline-offset-4 ' +
  'transition-colors hover:text-bd-violet-700 hover:decoration-current'

// For links inside running text: the ::after pad gives a 44 px tall tap
// area on phones without changing the line height around them.
export const authLinkClass =
  authLinkBaseClass + " after:absolute after:-inset-x-1 after:-inset-y-3 after:content-['']"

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
      {subtitle && <p className="mt-3 text-[15px] leading-relaxed text-bd-slate sm:text-[16px]">{subtitle}</p>}
    </div>
  )
}

/** Round icon badge for the confirmation and error states: Plum on a
 *  peach "pillow" (11:1), or the error red on a pale red tint. */
export function AuthStatusIcon({
  tone = 'default',
  theme = 'public',
  children,
}: {
  tone?: 'default' | 'danger' | 'warning'
  theme?: 'public' | 'app'
  children: React.ReactNode
}) {
  const styles =
    theme === 'app'
      ? tone === 'danger'
        ? 'bg-danger-subtle text-danger'
        : tone === 'warning'
          ? 'bg-warning-subtle text-warning'
          : 'bg-brand-subtle text-brand-text'
      : tone === 'danger'
        ? 'bg-bd-danger/10 text-bd-danger'
        : tone === 'warning'
          ? 'bg-bd-peach/40 text-[#7A4510]'
          : 'bg-bd-violet-100 text-bd-violet-700'
  return (
    <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${styles}`}>
      {children}
    </div>
  )
}

/**
 * Beddilo lockup for owner-facing (teal) screens: the neutral ink mark and
 * the name in text. The wordmark's b is violet, which the owner app never
 * uses.
 */
export function AppLogo({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-text-primary ${className ?? ''}`}>
      <BeddiloMark tone="ink" variant="small" title="" className="size-7 sm:size-8" />
      <span className="font-display text-[17px] font-bold tracking-[-0.02em] sm:text-[19px]">Beddilo</span>
    </span>
  )
}

/* ── Page shell ──────────────────────────────────────────────────── */

const CARD_CLASS =
  'bd-card p-6 shadow-[0_24px_48px_-20px_rgba(34,20,48,0.35),0_0_0_1px_rgba(34,20,48,0.06)] sm:p-10'

/** Owner-facing variant: app surface, 12 px radius, warm shadow. */
const APP_CARD_CLASS =
  'rounded-xl border border-border bg-surface p-6 shadow-[0_24px_48px_-24px_rgba(28,27,24,0.35)] sm:p-10'

/**
 * The homepage band (decision 15), shortened so the form starts high on a
 * phone. A clean violet blend with no muddy violet→peach midtone: the peach
 * is a flat wedge riding the slanted edge, as on the homepage hero. The
 * card overlaps the slant on purpose (like the homepage search panel); the
 * band is decoration only (aria-hidden) and never holds text.
 */
function AuthBand({ tone }: { tone: 'brand' | 'quiet' | 'app' }) {
  const shape = '[clip-path:polygon(0_0,100%_0,100%_72%,0_100%)]'
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[176px] sm:h-[320px]">
      <div
        className={`absolute inset-0 ${shape} ${
          tone === 'brand'
            ? 'bg-[linear-gradient(115deg,#4A2BBE_0%,#5A39DB_40%,#6240E3_68%,#7553EA_100%)]'
            : tone === 'app'
              ? 'bg-[linear-gradient(115deg,#0F2C32_0%,#173B42_55%,#1F4A52_100%)]'
              : 'bg-bd-lilac-200'
        }`}
      />
      {tone === 'brand' && (
        <>
          {/* soft light from the top-right, violet only */}
          <div className={`absolute inset-0 ${shape} bg-[radial-gradient(60%_90%_at_85%_0%,rgba(255,255,255,0.14),transparent_70%)]`} />
          {/* peach wedge along the slanted edge, lower right (desktop only:
              on a phone the full-width card hides all but a stray sliver) */}
          <div className="absolute inset-0 hidden bg-bd-peach [clip-path:polygon(58%_83.8%,100%_72%,100%_61%)] sm:block" />
        </>
      )}
    </div>
  )
}

/**
 * Whole page for every auth and status screen: header (identity on the
 * left, Home link on the right), the slanted band, one 460 px card at the
 * same position on every page, and a footer line. Below the band the page
 * is tinted (Lilac Mist, or the warm app canvas) so the lower half of a
 * tall screen never reads as an empty white sheet.
 *
 * `identity` replaces the Beddilo logo (the tenant-branded login), and
 * `band="quiet"` swaps the violet band for lilac there, so a property's
 * own brand isn't dressed in Beddilo's colours. `theme="app"` is the
 * owner-facing variant (deep teal band, warm canvas, no violet), used by
 * the suspended page.
 */
export function AuthShell({
  children,
  identity,
  homeLink = true,
  band = 'brand',
  theme = 'public',
  footer,
  card = true,
}: {
  children: React.ReactNode
  identity?: React.ReactNode
  homeLink?: boolean
  band?: 'brand' | 'quiet'
  theme?: 'public' | 'app'
  footer?: React.ReactNode
  /** false for content that shouldn't sit on a card (the loading spinner) */
  card?: boolean
}) {
  const app = theme === 'app'
  return (
    <div
      className={`${app ? 'app-ui bg-background text-text-primary' : 'bg-bd-lilac text-bd-ink selection:bg-bd-violet/20'} flex min-h-[100dvh] flex-col antialiased`}
      style={{
        // Clears the notch/status bar and home indicator inside the native
        // app, where viewport-fit=cover (see app/layout.tsx) makes env()
        // non-zero; resolves to 0 in a regular browser.
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <header className={app ? 'border-b border-border bg-surface' : 'border-b border-bd-ink/10 bg-white'}>
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
          {identity ?? (
            homeLink ? (
              <Link href="/" aria-label="Beddilo home" className={`-mx-1 inline-flex min-h-11 items-center rounded-md px-1 ${app ? 'text-text-primary' : 'bd-focus text-bd-plum'}`}>
                {app ? <AppLogo /> : <BeddiloWordmark className="h-7 w-auto sm:h-8" title="" />}
              </Link>
            ) : app ? (
              <AppLogo />
            ) : (
              <BeddiloWordmark className="h-7 w-auto text-bd-plum sm:h-8" title="Beddilo" />
            )
          )}
          {homeLink && (
            <Link
              href="/"
              className={
                app
                  ? '-mr-2 inline-flex min-h-[44px] items-center gap-1 rounded-md px-3 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-sunken hover:text-text-primary'
                  : 'bd-focus -mr-2 inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 text-[14px] font-semibold text-bd-slate transition-colors hover:bg-bd-lilac hover:text-bd-ink'
              }
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Home
            </Link>
          )}
        </div>
      </header>

      <main className="relative isolate flex flex-1 flex-col px-4 pb-10 pt-6 sm:px-6 sm:pb-16 sm:pt-12">
        <AuthBand tone={app ? 'app' : band} />
        <div className="mx-auto w-full max-w-[460px]">
          {card ? <div className={app ? APP_CARD_CLASS : CARD_CLASS}>{children}</div> : children}
          <p className={`mt-6 text-center text-[13px] sm:mt-8 ${app ? 'text-text-tertiary' : 'text-bd-slate'}`}>
            {footer ?? `© ${new Date().getFullYear()} Beddilo`}
          </p>
        </div>
      </main>
    </div>
  )
}

/**
 * Auth screens outside app/(auth) — invite, set password, verify code,
 * email confirm — which run on tenant hosts before a session exists. Same
 * shell, header and footer as the sign-in pages.
 */
export function AuthPage({ children }: { children: React.ReactNode }) {
  return <AuthShell>{children}</AuthShell>
}

/**
 * The one pattern for result and error states (invalid link, offline,
 * suspended, 404, crash): a round icon, an optional eyebrow ("Error 404"),
 * the title, one or two sentences, then a full-width primary action and an
 * optional quiet secondary link underneath. Everything centred.
 */
export function StatusCard({
  theme = 'public',
  icon,
  tone = 'default',
  eyebrow,
  title,
  children,
  primary,
  secondary,
  note,
}: {
  theme?: 'public' | 'app'
  icon: React.ReactNode
  tone?: 'default' | 'danger' | 'warning'
  eyebrow?: string
  title: string
  children?: React.ReactNode
  /** Full-width primary action (a <Link>/<a>/<button> already styled, or use statusPrimaryClass) */
  primary?: React.ReactNode
  /** Quiet text link under the primary action */
  secondary?: React.ReactNode
  /** Small print at the bottom (reference code, contact line) */
  note?: React.ReactNode
}) {
  const app = theme === 'app'
  return (
    // Left-aligned like the sign-in form cards: long bodies read better
    // ragged-right than centred, and every status page shares one layout.
    <div className="flex flex-col items-start text-left">
      <AuthStatusIcon tone={tone} theme={theme}>{icon}</AuthStatusIcon>
      {eyebrow && (
        <p className={`num mt-5 text-[13px] font-semibold ${app ? 'text-text-tertiary' : 'text-bd-slate'}`}>{eyebrow}</p>
      )}
      <h1
        className={`${eyebrow ? 'mt-1' : 'mt-5'} text-balance font-display text-[26px] font-bold leading-[1.1] tracking-[-0.03em] sm:text-[30px] ${
          app ? 'text-text-primary' : 'text-bd-ink'
        }`}
      >
        {title}
      </h1>
      {children && (
        <div className={`mt-3 text-pretty text-[15px] leading-relaxed sm:text-[16px] ${app ? 'text-text-secondary' : 'text-bd-slate'}`}>
          {children}
        </div>
      )}
      {(primary || secondary) && (
        <div className="mt-6 flex w-full flex-col items-center gap-2">
          {primary}
          {secondary}
        </div>
      )}
      {note && (
        <div className={`mt-6 w-full border-t pt-5 text-[14px] leading-relaxed ${app ? 'border-border text-text-secondary' : 'border-bd-ink/[0.08] text-bd-slate'}`}>
          {note}
        </div>
      )}
    </div>
  )
}

/** Class for StatusCard's secondary text link (44 px tall). */
export function statusSecondaryClass(theme: 'public' | 'app' = 'public') {
  return theme === 'app'
    ? 'inline-flex min-h-[44px] items-center rounded-md px-3 text-[15px] font-medium text-brand-text underline-offset-4 hover:underline'
    : `${authLinkClass} inline-flex min-h-[44px] items-center text-[15px]`
}

/** A full status page: the shell plus one StatusCard. */
export function StatusPage({
  theme = 'public',
  homeLink = true,
  footer,
  ...card
}: React.ComponentProps<typeof StatusCard> & { homeLink?: boolean; footer?: React.ReactNode }) {
  return (
    <AuthShell theme={theme} homeLink={homeLink} footer={footer}>
      <StatusCard theme={theme} {...card} />
    </AuthShell>
  )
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
