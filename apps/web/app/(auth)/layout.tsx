import type { Metadata } from 'next'
import { headers } from 'next/headers'

import { AuthShell } from '@/components/auth/auth-ui'

export const metadata: Metadata = { title: 'Sign in' }

const VIOLET = '#6240E3'

/**
 * Auth layout — the homepage's "Studio" look: white header with the logo,
 * the slanted violet-to-peach band, and the form on a white card that
 * overlaps the band's edge (components/auth/auth-ui.tsx, AuthShell).
 * Tenant-branded variant: the tenant's own logo, or their name with an
 * initial tile in their brand colour, over a quiet lilac band instead.
 */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const headersList  = await headers()
  const tenantName   = headersList.get('x-tenant-name')
  const tenantLogo   = headersList.get('x-tenant-logo')
  const tenantColor  = headersList.get('x-tenant-color')
  const isTenantPage = !!tenantName

  const tenantIdentity = !isTenantPage ? undefined : tenantLogo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={tenantLogo} alt={tenantName} className="h-9 w-auto max-w-[160px] object-contain" />
  ) : (
    <div className="flex min-w-0 items-center gap-2.5">
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
        style={{ background: tenantColor || VIOLET }}
      >
        <span className="text-[15px] font-bold text-white">{tenantName.substring(0, 1).toUpperCase()}</span>
      </div>
      <span className="truncate font-display text-[17px] font-bold tracking-[-0.02em] text-bd-ink">{tenantName}</span>
    </div>
  )

  return (
    <AuthShell
      homeLink
      identity={tenantIdentity}
      band={isTenantPage ? 'quiet' : 'brand'}
      footer={
        isTenantPage
          ? `© ${new Date().getFullYear()} ${tenantName} · Powered by Beddilo`
          : `© ${new Date().getFullYear()} Beddilo`
      }
    >
      {children}
    </AuthShell>
  )
}
