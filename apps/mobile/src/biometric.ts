import { NativeBiometric } from '@capgo/capacitor-native-biometric'
import { log } from './log'

/**
 * Biometric lock over a signed-in session (cold launch only).
 *
 * Nothing is stored: the WebView keeps the Supabase session cookies; this
 * only decides whether the page underneath may be seen. If the device has
 * no biometrics (or none enrolled) the app opens as a website would.
 * Cancelling does NOT let the user in — the lock screen stays, with an
 * Unlock button to try again (the old shell continued on failure, which
 * made the lock decorative).
 */
export async function lockUntilVerified(): Promise<void> {
  let available = false
  try {
    available = (await NativeBiometric.isAvailable()).isAvailable
  } catch (err) {
    log.warn('biometric: availability check failed', { err: String(err) })
  }
  if (!available) return

  const screen = showLockScreen()
  for (;;) {
    if (await verify()) {
      screen.remove()
      return
    }
    await screen.waitForUnlockTap()
  }
}

async function verify(): Promise<boolean> {
  try {
    await NativeBiometric.verifyIdentity({
      reason:   'Unlock Beddilo',
      title:    'Unlock Beddilo',
      subtitle: 'Confirm it’s you to continue',
      negativeButtonText: 'Cancel',
    })
    return true
  } catch (err) {
    log.info('biometric: not verified', { err: String(err) })
    return false
  }
}

const MARK =
  '<svg viewBox="-19.5 -25.5 772 772" width="72" height="72" aria-hidden="true">' +
  '<rect x="-19.5" y="-25.5" width="772" height="772" rx="174" fill="#6240E3"/>' +
  '<path fill="#fff" fill-rule="evenodd" d="M137 172.5A74.5 74.5 0 0 1 286 172.5V250H409.5A186.5 186.5 0 0 1 409.5 623H197A60 60 0 0 1 137 563ZM250.5 383H464.5A62.5 62.5 0 0 1 464.5 508H250.5A62.5 62.5 0 0 1 250.5 383Z"/>' +
  '<path fill="#FDC58A" d="M241 402H310A46 46 0 0 1 310 494H241A46 46 0 0 1 241 402Z"/></svg>'

function showLockScreen(): { remove(): void; waitForUnlockTap(): Promise<void> } {
  const el = document.createElement('div')
  el.setAttribute('role', 'dialog')
  el.setAttribute('aria-modal', 'true')
  el.setAttribute('aria-label', 'Beddilo is locked')
  el.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:2147483647', 'background:#fff',
    'display:flex', 'flex-direction:column', 'align-items:center', 'justify-content:center',
    'gap:20px', 'padding:24px', 'text-align:center', 'color:#1c1917',
    'font-family:Inter,system-ui,-apple-system,Roboto,sans-serif',
  ].join(';')
  el.innerHTML =
    MARK +
    '<div><p style="margin:0;font-size:20px;font-weight:600;letter-spacing:-0.01em">Beddilo is locked</p>' +
    '<p style="margin:6px 0 0;font-size:15px;color:#57534e">Unlock with your fingerprint or face.</p></div>' +
    '<button type="button" style="margin-top:8px;min-height:48px;padding:0 28px;border:0;border-radius:12px;' +
    'background:#1c1917;color:#fff;font:inherit;font-size:16px;font-weight:600">Unlock</button>'
  ;(document.body ?? document.documentElement).appendChild(el)
  const button = el.querySelector('button')!
  return {
    remove: () => el.remove(),
    waitForUnlockTap: () => new Promise<void>((resolve) => button.addEventListener('click', () => resolve(), { once: true })),
  }
}
