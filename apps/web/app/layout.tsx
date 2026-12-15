import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { headers } from 'next/headers'

import { TenantProvider } from '@/components/providers/tenant-provider'
import { QueryProvider } from '@/components/providers/query-provider'
import { AuthTokenHandler } from '@/components/providers/auth-token-handler'
import { Toaster } from '@/components/ui/toaster'
import { ServiceWorkerRegister } from '@/components/pwa/service-worker-register'
import { isInAppUserAgent } from '@/lib/native/in-app'
import '@/app/globals.css'

// ── Font loading ─────────────────────────────────────────────────────────────
// Bundled variable fonts (app/fonts, see LICENSES.md there), subset to Latin
// and Latin Extended so the cedi sign is included. Local files mean a build
// never fails because Google Fonts didn't answer.
const fontSans = localFont({
  src: './fonts/Inter.woff2',
  weight: '100 900',
  variable: '--font-sans',
  display: 'swap',
})

const fontDisplay = localFont({
  src: './fonts/Lexend.woff2',
  weight: '100 900',
  variable: '--font-display',
  display: 'swap',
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

/** Convert a #rrggbb hex string to HSL components string "H S% L%" */
function hexToHslComponents(hex: string): string | null {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return null
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  let h = 0, s = 0
  const l = (max + min) / 2
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break
      case g: h = ((b - r) / d + 2) / 6; break
      case b: h = ((r - g) / d + 4) / 6; break
    }
  }
  const hDeg = Math.round(h * 360)
  const sPct = Math.round(s * 100)
  const lPct = Math.round(l * 100)
  return `${hDeg} ${sPct}% ${lPct}%`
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
      lang="en"
      suppressHydrationWarning
      className={`overflow-x-clip${inApp ? ' in-app' : ''} ${fontSans.variable} ${fontDisplay.variable} ${fontMono.variable} ${fontCedi.variable}`}
    >
      <head>
        {/* Inject tenant primary color as CSS variable override */}
        {tenantColor && (() => {
          // tenantColor from DB is hex (#1B4F72). CSS variable must be HSL
          // components (without hsl() wrapper) because Tailwind uses hsl(var(...)).
          const hsl = tenantColor.startsWith('#')
            ? hexToHslComponents(tenantColor)
            : tenantColor // already HSL components
          if (!hsl) return null
          // Derive a slightly darker hover shade
          const [hDeg, sPct, lRaw] = hsl.split(/[\s%]+/).map(Number)
          const lHover = Math.max(lRaw - 6, 5)
          const css = [
            `--color-brand: ${hDeg} ${sPct}% ${lRaw}%;`,
            `--color-brand-hover: ${hDeg} ${sPct}% ${lHover}%;`,
            `--color-brand-active: ${hDeg} ${sPct}% ${Math.max(lRaw - 12, 5)}%;`,
            `--color-brand-subtle: ${hDeg} ${sPct}% 95%;`,
            `--color-sidebar-item-active: ${hDeg} ${sPct}% ${Math.max(lRaw - 8, 10)}%;`,
          ].join(' ')
          return (
            <style dangerouslySetInnerHTML={{ __html: `:root { ${css} }` }} />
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
            {children}
            <Toaster />
            <ServiceWorkerRegister />
          </QueryProvider>
        </TenantProvider>
      </body>
    </html>
  )
}
