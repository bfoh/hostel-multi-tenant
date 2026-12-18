import { App, type URLOpenListenerEvent } from '@capacitor/app'
import { PORTAL_BASE, isBeddiloHost } from './config'
import { log } from './log'

// Set once this page has started leaving for another one.
let leaving = false

/**
 * Send the WebView to a path on the app host (push taps, role routing).
 * `replace` keeps the hop out of history, so Android's back button doesn't
 * return to a page that would only redirect forward again. `automatic`
 * navigations (sending a signed-in owner to their home screen) give way to
 * one the person asked for (a notification tap or a link) that has already
 * started; otherwise the automatic one would win the race on a cold start.
 */
export function navigateWebview(path: string, { replace = false, automatic = false } = {}): void {
  if (automatic && leaving) return
  if (!path.startsWith('/') || path.startsWith('//')) {
    log.warn('deep-link: refusing non-absolute path', { path })
    return
  }
  const target = new URL(path, PORTAL_BASE)
  if (window.location.host === target.host && window.location.pathname + window.location.search === path) {
    return // already there (main.js runs on every page; don't loop)
  }
  log.info('deep-link: navigating', { path, automatic })
  leaving = true
  if (replace) window.location.replace(target.href)
  else window.location.assign(target.href)
}

/**
 * Guest pages that belong to the host they were sent from (a property's own
 * site, <slug>.gh-hostels.com): they keep that host. Every other page that
 * opens the app is a signed-in page (dashboard, messages, bookings…).
 */
const HOST_BOUND_SECTIONS = ['/listing', '/browse', '/book', '/visit', '/checkin', '/order', '/portal']

/**
 * Where a link that opened the app should go. Signed-in pages move to the
 * app host, where the app's sign-in lives (cookies are per host): an emailed
 * https://gh-hostels.com/messages link would otherwise ask the owner to sign
 * in again. Returns null for links that aren't Beddilo's.
 */
export function inAppTarget(href: string): string | null {
  const url = new URL(href)
  if (url.protocol !== 'https:' || !isBeddiloHost(url.host)) return null
  const path = url.pathname
  const hostBound = path === '/' || HOST_BOUND_SECTIONS.some((s) => path === s || path.startsWith(`${s}/`))
  if (hostBound) return url.href
  const app = new URL(PORTAL_BASE)
  url.protocol = app.protocol
  url.host = app.host
  return url.href
}

/**
 * Links that open the app (App Links on Android, Universal Links on iOS;
 * the list is apps/web/lib/native/app-link-paths.ts): stay on Beddilo hosts.
 */
export function setupDeepLinks(): void {
  void App.addListener('appUrlOpen', (event: URLOpenListenerEvent) => {
    try {
      const target = inAppTarget(event.url)
      if (!target) {
        log.warn('deep-link: ignored', { url: event.url })
        return
      }
      if (target === window.location.href) return
      log.info('deep-link: opening', { url: target })
      leaving = true
      window.location.assign(target)
    } catch (err) {
      log.error('deep-link: parse failed', err)
    }
  })
}
