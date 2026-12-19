'use client'

/**
 * /auth/invite — landing page for Supabase invite emails.
 *
 * Supabase invite emails embed the session as a URL hash fragment
 * (#access_token=...&refresh_token=...). Server components cannot read
 * hash fragments, so this client component handles the exchange.
 *
 * It calls setSession() directly — more reliable than onAuthStateChange
 * because it works even when a different user is already logged in
 * (e.g. admin testing the occupant invite link on the same browser).
 */

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { AlertCircle } from 'lucide-react'
import {
  AuthLoading,
  AuthPage,
  StatusCard,
  statusSecondaryClass,
  authPrimaryButtonClass,
} from '@/components/auth/auth-ui'
import { bareRootDomain } from '@/lib/tenant/host-classification'

export default function InvitePage() {
  const router = useRouter()
  const [error, setError] = useState<{ title: string; body: string } | null>(null)

  useEffect(() => {
    const fullHash = window.location.hash
    const hash     = fullHash.substring(1)
    const params       = new URLSearchParams(hash)
    const accessToken  = params.get('access_token')
    const refreshToken = params.get('refresh_token')

    // Surface Supabase auth-error hashes (#error=access_denied&...) instead of
    // leaving the user staring at a stuck spinner.
    if (params.has('error') || params.has('error_code')) {
      const code = params.get('error_code') ?? params.get('error') ?? ''
      const desc = params.get('error_description')?.replace(/\+/g, ' ')
      if (code === 'otp_expired' || /expired/i.test(desc ?? '')) {
        setError({ title: 'This invite has expired', body: 'Invite links work for 1 hour. Ask whoever invited you to send a new one.' })
      } else {
        setError({ title: 'This invite link doesn’t work', body: 'It may have been used already. Ask whoever invited you to send a new one.' })
      }
      return
    }

    if (!accessToken || !refreshToken) {
      setError({ title: 'This invite link is incomplete', body: 'Part of the link is missing, perhaps cut off when it was copied. Open it again from the email, or ask for a new one.' })
      return
    }

    const supabase = createClient()

    supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
      .then(async ({ data: { session }, error: sessionError }) => {
        if (sessionError || !session) {
          setError({ title: 'This invite link doesn’t work', body: 'It has expired or has been used already. Ask whoever invited you to send a new one.' })
          return
        }

        // Clear the hash so it isn't reprocessed on refresh
        window.history.replaceState(null, '', window.location.pathname)

        // The invite token was minted before the occupant row had user_id set,
        // so the JWT hook couldn't inject tenant_id/tenant_name at that time.
        // Refreshing the session triggers the hook again now that the occupant
        // is linked — the new JWT will carry the correct tenant claims.
        const { data: { session: refreshed } } = await supabase.auth.refreshSession()

        const portalType = session.user.user_metadata?.portal_type

        // Resolve the correct base URL for this tenant so the user lands on
        // their hostel's domain, not the generic platform domain.
        // JWT claims carry tenant_domain (custom domain) and tenant_slug as fallback.
        const claims      = refreshed?.access_token
          ? JSON.parse(atob(refreshed.access_token.split('.')[1]))
          : {}
        const tenantDomain = claims?.tenant_domain as string | undefined  // e.g. "app.myhostel.com"
        const tenantSlug   = claims?.tenant_slug   as string | undefined
        const appDomain    = bareRootDomain(process.env.NEXT_PUBLIC_APP_DOMAIN ?? 'gh-hostels.com')
        const currentHost  = window.location.hostname

        // Only redirect cross-domain if we're on the platform root. Excludes
        // app.<domain>: the Capacitor mobile shell is locked to that single
        // fixed host (see lib/auth/mobile-context.ts) and its WKWebView hands
        // cross-origin navigations off to the system browser, which has no
        // session on the tenant subdomain and bounces to its own /login.
        const onPlatformRoot =
          currentHost === appDomain ||
          currentHost === 'gh-hostels.com'

        let tenantBase = ''
        if (onPlatformRoot) {
          if (tenantDomain) {
            tenantBase = `https://${tenantDomain}`
          } else if (tenantSlug) {
            tenantBase = `https://${tenantSlug}.${appDomain}`
          }
        }

        // The session cookie Supabase wrote during setSession() is bound to
        // the host this page is currently served from. If the tenant lives
        // on a different host (custom domain or slug subdomain) and we just
        // redirect to it, the next request arrives without a session cookie
        // and middleware bounces the user to /login. To fix that we replay
        // the same hash on the tenant host — this page re-runs there,
        // re-establishes the session against THAT origin, and only then
        // forwards to the password-set screen.
        const targetHost = tenantBase ? new URL(tenantBase).host : currentHost
        const needsCrossDomain = tenantBase && targetHost !== currentHost

        const finalDest =
          portalType === 'occupant' ? '/occupant-portal'
          : portalType === 'staff'  ? '/staff-portal'
          : '/dashboard'

        if (needsCrossDomain) {
          // Bounce to tenant host with the same hash so setSession runs on the
          // correct origin. We keep ?xfer=1 so the destination knows it's
          // already been refreshed and skips the redundant cross-domain hop.
          window.location.href = `${tenantBase}/auth/invite?xfer=1${window.location.hash}`
          return
        }

        // Use a hard navigation so the browser sends a fresh HTTP request,
        // ensuring middleware reads the newly-set session cookies. After they
        // pick a password we forward to their actual portal — the magic-link
        // sign-in puts them in a session WITHOUT a password set, so the next
        // login attempt would fail until they set one.
        const baseForFinal = tenantBase || ''
        window.location.href = `${baseForFinal}/auth/set-password?next=${encodeURIComponent(finalDest)}`
      })
  }, [router])

  if (error) {
    return (
      <AuthPage>
        <StatusCard
          tone="danger"
          icon={<AlertCircle className="h-7 w-7" aria-hidden="true" />}
          title={error.title}
          // Someone opening an invite has no password yet, so "sign in" is
          // the wrong first step: help them ask whoever invited them for a
          // new one (their own mail app; we don't know that address).
          primary={
            <a
              href={`mailto:?subject=${encodeURIComponent('Please send me a new invite')}&body=${encodeURIComponent('Hi, my invite link to Beddilo didn’t work. Could you send me a new one? Thanks.')}`}
              className={authPrimaryButtonClass}
            >
              Ask for a new invite
            </a>
          }
          secondary={<a href="/login" className={statusSecondaryClass()}>Already set a password? Sign in</a>}
        >
          {error.body}
        </StatusCard>
      </AuthPage>
    )
  }

  return <AuthLoading label="Setting up your account…" />
}
