import { PushNotifications, type ActionPerformed, type Token } from '@capacitor/push-notifications'
import { Capacitor } from '@capacitor/core'
import { APP_VERSION, PORTAL_BASE, nativeInfo } from './config'
import { log } from './log'
import { KEYS, getPref, setPref } from './storage'

/**
 * Every page: a tapped notification opens its `path`. A tap that cold-
 * started the app is held by the plugin until this listener exists.
 */
export function listenForPushTaps(onPath: (path: string) => void): void {
  if (!nativeInfo().pushReady) return
  void PushNotifications.addListener('pushNotificationActionPerformed', (action: ActionPerformed) => {
    const path = action.notification.data?.path
    onPath(typeof path === 'string' && path.startsWith('/') ? path : '/')
  })
}

/**
 * Once per app session, signed-in users only: ask permission (first time
 * only; the OS remembers the answer) and send the device token to
 * /api/push/register. Skipped when the build has no Firebase config.
 */
export async function registerForPush(): Promise<void> {
  if (!nativeInfo().pushReady) {
    log.info('push: no Firebase config in this build, skipping')
    return
  }

  let perm = await PushNotifications.checkPermissions()
  if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') {
    perm = await PushNotifications.requestPermissions()
  }
  if (perm.receive !== 'granted') {
    log.info('push: permission not granted', { receive: perm.receive })
    return
  }

  await PushNotifications.addListener('registration', async (token: Token) => {
    const previous = await getPref(KEYS.PUSH_TOKEN)
    try {
      const res = await fetch(`${PORTAL_BASE}/api/push/register`, {
        method:      'POST',
        credentials: 'include',
        headers:     { 'Content-Type': 'application/json' },
        body:        JSON.stringify({
          token:       token.value,
          platform:    Capacitor.getPlatform(),
          app_version: APP_VERSION,
        }),
      })
      if (res.ok && previous !== token.value) await setPref(KEYS.PUSH_TOKEN, token.value)
      log.info('push: registered', { status: res.status })
    } catch (err) {
      log.error('push: register request failed', err)
    }
  })
  await PushNotifications.addListener('registrationError', (err) => log.error('push: registrationError', err))
  await PushNotifications.register()
}
