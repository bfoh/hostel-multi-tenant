import { App, type AppState } from '@capacitor/app'
import { isBeddiloHost } from './config'
import { log } from './log'
import { onRouteChange } from './route-change'

/**
 * After a long time in the background the OS has usually suspended the
 * WebView's timers and sockets, so live screens (messages, bookings) can
 * look connected while receiving nothing. Reloading fixes that — but a
 * reload also wipes anything typed and would break a Paystack checkout
 * the guest left to approve a mobile-money prompt. So: reload only after
 * 10 minutes away, only on Beddilo pages, and never once a form on the
 * page has been edited. Shorter breaks just re-fire the browser's own
 * focus/visibility events so pages can refresh themselves.
 */
const RELOAD_AFTER_BACKGROUND_MS = 10 * 60_000

let backgroundedAt: number | null = null
let pageHasEdits = false

export function setupAppLifecycle(): void {
  document.addEventListener('input', () => { pageHasEdits = true }, { capture: true })
  // Next.js client navigations don't reload the page; a new route means
  // the earlier edits were submitted or abandoned.
  onRouteChange(() => { pageHasEdits = false })

  void App.addListener('appStateChange', (state: AppState) => {
    if (!state.isActive) {
      backgroundedAt = Date.now()
      return
    }
    const awayMs = backgroundedAt ? Date.now() - backgroundedAt : 0
    backgroundedAt = null

    if (awayMs >= RELOAD_AFTER_BACKGROUND_MS && isBeddiloHost(window.location.host) && !pageHasEdits) {
      log.info('lifecycle: reloading after long background', { awayMs })
      window.location.reload()
      return
    }
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('focus'))
  })
}
