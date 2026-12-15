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
 * Links that open the app (App Links / Universal Links once the domain
 * association files are published): stay on Beddilo hosts only.
 */
export function setupDeepLinks(): void {
  void App.addListener('appUrlOpen', (event: URLOpenListenerEvent) => {
    try {
      const url = new URL(event.url)
      if (url.protocol === 'https:' && isBeddiloHost(url.host)) {
        if (url.href !== window.location.href) window.location.assign(url.href)
      } else {
        log.warn('deep-link: ignored', { url: event.url })
      }
    } catch (err) {
      log.error('deep-link: parse failed', err)
    }
  })
}
