import { SITE_URL } from '@/lib/brand'
import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { brandCssVars, parseColor, propertyThemeStyle } from '@/lib/color/brand-tokens'
import { headers } from 'next/headers'

import { TenantProvider } from '@/components/providers/tenant-provider'
import { QueryProvider } from '@/components/providers/query-provider'
import { AuthTokenHandler } from '@/components/providers/auth-token-handler'
import { Toaster } from '@/components/ui/toaster'
import { ConfirmProvider } from '@/components/ui/confirm-dialog'
import { ServiceWorkerRegister } from '@/components/pwa/service-worker-register'
import { isInAppUserAgent } from '@/lib/native/in-app'
import '@/app/globals.css'

// ── Font loading ─────────────────────────────────────────────────────────────
// Bundled variable fonts (app/fonts, see LICENSES.md there), subset to Latin
// and Latin Extended so the cedi sign is included. Local files mean a build
// never fails because Google Fonts didn't answer.
// Both are preloaded. Inter swaps onto a metric-matched Arial fallback (no
// layout shift). Lexend is only used for headings: "fallback" holds them
// back for about 100 ms, enough on a normal connection to avoid flashing
// them in a system font (round-2 login flash), without the up-to-three-
// second blank headings "block" gave slow phones (Largest Contentful Paint).
const fontSans = localFont({
  src: './fonts/Inter.woff2',
  weight: '100 900',
  variable: '--font-sans',
  display: 'swap',
  preload: true,
  adjustFontFallback: 'Arial',
})

const fontDisplay = localFont({
  src: './fonts/Lexend.woff2',
  weight: '100 900',
  variable: '--font-display',
  display: 'fallback',
  preload: true,
  adjustFontFallback: 'Arial',
})

const fontMono = localFont({
  src: './fonts/JetBrainsMono.woff2',
  weight: '100 800',
  variable: '--font-mono',
  display: 'swap',
  preload: false,
})

// Only Inter's cedi sign (1.4 KB). It sits first in the mono stack because
// JetBrains Mono has no ₵, so amounts like GH₵1,200 set in mono would
// otherwise borrow the sign from a system font.
const fontCedi = localFont({
  src: './fonts/InterCedi.woff2',
  weight: '100 900',
  variable: '--font-cedi',
  display: 'swap',
  preload: false,
  // No metric-matched fallback face: it would cover every character and
  // hide JetBrains Mono behind it.
  adjustFontFallback: false,
})

// ── Metadata ─────────────────────────────────────────────────────────────────
// When a tenant is resolved (via middleware injecting x-tenant-* headers),
// rebrand the tab title, applicationName, and favicon to the tenant. Falls
// back to the platform identity on the marketing / auth / portal pages.
export async function generateMetadata(): Promise<Metadata> {
  const headersList  = await headers()
  const tenantName   = headersList.get('x-tenant-name')
  const tenantLogo   = headersList.get('x-tenant-logo')
  const tenantFavicon = headersList.get('x-tenant-favicon')

  const brand = tenantName?.trim() || 'Beddilo'
  // Prefer an explicit favicon; fall back to the tenant's logo (browsers
  // gracefully downscale PNG/SVG for the tab icon); otherwise platform SVG.
  const iconHref = tenantFavicon || tenantLogo || '/icons/icon-small.svg'
  const appleIconHref = tenantLogo || tenantFavicon || '/icons/apple-touch-icon.png'

  return {
    // Child titles get " — <brand>" appended; a title that already names a
    // brand uses { absolute } so it is not repeated.
    title: {
      default: brand,
      template: `%s — ${brand}`,
    },
    description: tenantName
      ? `${brand} — property management dashboard.`
      : 'Beddilo — a world of stays. Find hotels, student hostels and apartments, and manage your property in one place.',
    applicationName: brand,
    keywords: ['accommodation booking', 'hotels', 'student hostels', 'apartments', 'property management'],
    robots: { index: false, follow: false }, // default no-index; tenant pages opt-in
    // Relative image and page URLs (the site's share image, above all)
    // resolve against the marketplace's own address. Without it Next falls
    // back to the Vercel project's production domain, which pointed share
    // images at a domain not yet serving the site.
    metadataBase: new URL(SITE_URL),
    manifest: '/manifest.webmanifest',
    appleWebApp: {
      capable: true,
      title: brand,
      statusBarStyle: 'default',
    },
    formatDetection: { telephone: false },
    icons: {
      icon: iconHref,
      apple: appleIconHref,
    },
  }
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F7F5FB' },
    { media: '(prefers-color-scheme: dark)', color: '#0F0F0E' },
  ],
  width: 'device-width',
  initialScale: 1,
  // Required for iOS to expose env(safe-area-inset-*) CSS values at all —
  // without it, content simply stays clear of the notch/status bar/home
  // indicator automatically and no safe-area CSS anywhere in the app has
  // any effect. The mobile app (Capacitor, edge-to-edge WKWebView) needs
  // pages to handle their own safe-area padding explicitly instead.
  viewportFit: 'cover',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const headersList = await headers()
  const tenantId = headersList.get('x-tenant-id')
  const tenantSlug = headersList.get('x-tenant-slug')
  const tenantName = headersList.get('x-tenant-name')
  const tenantColor = headersList.get('x-tenant-color')
  const tenantLogo = headersList.get('x-tenant-logo')
  const inApp = isInAppUserAgent(headersList.get('user-agent'))

  return (
    <html
      lang="en-GH"
      suppressHydrationWarning
      className={`overflow-x-clip${inApp ? ' in-app' : ''} ${fontSans.variable} ${fontDisplay.variable} ${fontMono.variable} ${fontCedi.variable}`}
    >
      <head>
        {/* The property's own colour themes the owner app (--color-brand*)
            and its guest pages (--prop*). brand-tokens.ts guards contrast:
            the label colour on a brand fill, link text and the sidebar
            accent all reach 4.5:1 whatever colour the owner picked. With
            no colour set the CSS defaults apply: Deep Teal in the owner
            app, Beddilo violet for --prop on guest pages. */}
        {tenantColor && parseColor(tenantColor) && (() => {
          const prop = propertyThemeStyle(tenantColor)
          const propCss = ['--prop', '--prop-hover', '--prop-soft', '--prop-ink', '--prop-text']
            .map((k) => `${k}: ${prop[k]};`)
            .join(' ')
          return (
            <style
              dangerouslySetInnerHTML={{ __html: `:root { ${brandCssVars(tenantColor)} ${propCss} }` }}
            />
          )
        })()}
        {/*
         * Favicon + apple-touch-icon are emitted by generateMetadata() above,
         * which already picks tenant favicon_url / logo_url / platform default.
         */}
      </head>
      <body className="overflow-x-clip">
        <TenantProvider
          tenantId={tenantId}
          tenantSlug={tenantSlug}
          tenantName={tenantName}
          tenantLogo={tenantLogo}
        >
          <QueryProvider>
            <AuthTokenHandler />
            <ConfirmProvider>{children}</ConfirmProvider>
            <Toaster />
            <ServiceWorkerRegister />
          </QueryProvider>
        </TenantProvider>
      </body>
    </html>
  )
}
