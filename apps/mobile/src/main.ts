import { Capacitor } from '@capacitor/core'
import { SplashScreen } from '@capacitor/splash-screen'
import { setupAppLifecycle } from './app-lifecycle'
import { lockUntilVerified } from './biometric'
import { setupCameraBridge } from './camera-bridge'
import { PORTAL_BASE, isBeddiloHost } from './config'
import { navigateWebview, setupDeepLinks } from './deep-links'
import { setupHapticsBridge } from './haptics-bridge'
import { log } from './log'
import { listenForPushTaps, registerForPush } from './push'
import { setupStatusBarContrast } from './status-bar'

/**
 * main.js is injected into EVERY page the WebView loads (MainActivity on
 * Android, MainViewController on iOS), and each page load starts with a
 * fresh `window`. So:
 *   - per page: native bridges, listeners, status-bar contrast, splash hide
 *   - once per app session (sessionStorage survives same-origin page loads
 *     but not a cold launch): biometric lock, push registration, routing
 *     signed-in users to their home screen
 */
const BOOTED_KEY = 'beddilo_native_booted'

interface RoleResponse {
  role:        'owner' | null
  is_occupant: boolean
  tenant_id:   string | null
  tenant_role: string | null
}

function everyPage(): void {
  setupCameraBridge()
  setupHapticsBridge()
  setupDeepLinks()
  setupAppLifecycle()
  setupStatusBarContrast()
  listenForPushTaps((path) => navigateWebview(path))
}

/** Resolves true when it sent the WebView to another page. */
async function oncePerSession(): Promise<boolean> {
  if (sessionStorage.getItem(BOOTED_KEY) === '1') return false
  sessionStorage.setItem(BOOTED_KEY, '1')

  const who = await fetchRole()
  if (!who || (who.tenant_role === null && !who.is_occupant)) return false

  // The splash is still up, so nothing private shows before the lock
  // screen is in place.
  await lockUntilVerified()
  void registerForPush().catch((err) => log.error('push: setup failed', err))
  return routeByRole(who)
}

async function fetchRole(): Promise<RoleResponse | null> {
  try {
    const res = await fetch(`${PORTAL_BASE}/api/mobile/role`, { credentials: 'include' })
    return res.ok ? ((await res.json()) as RoleResponse) : null
  } catch (err) {
    log.warn('role: request failed', { err: String(err) })
    return null
  }
}

/**
 * Owners → /owner-mobile, staff → /staff-mobile. Residents stay where the
 * web app put them (/occupant-portal). Only from the landing page, so a
 * cold start from a push tap or link isn't sent somewhere else.
 */
function routeByRole(who: RoleResponse): boolean {
  const path = window.location.pathname
  if (path !== '/' && path !== '/login' && path !== '/dashboard') return false
  const target =
    who.role === 'owner' || who.tenant_role === 'owner' ? '/owner-mobile'
    : who.tenant_role && who.tenant_role !== 'occupant' ? '/staff-mobile'
    : null
  if (!target) return false
  navigateWebview(target, { replace: true })
  return true
}

function hideSplash(): void {
  void SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => undefined)
}

function boot(): void {
  if (!Capacitor.isNativePlatform()) return
  // Android can report a page as loaded more than once; run once per page.
  const w = window as unknown as { __beddiloBooted?: boolean }
  if (w.__beddiloBooted) return
  w.__beddiloBooted = true
  everyPage()
  if (isBeddiloHost(window.location.host)) {
    // Keep the splash up while leaving for another page; that page hides it.
    oncePerSession()
      .then((navigating) => { if (!navigating) hideSplash() })
      .catch((err) => { log.error('boot: failed', err); hideSplash() })
  } else {
    hideSplash()
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true })
} else {
  boot()
}
