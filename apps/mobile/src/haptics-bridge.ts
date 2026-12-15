import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'

/** `window.GHHostelsHaptics` (see apps/web/lib/native/haptics.ts). Installed on every page. */
export function setupHapticsBridge(): void {
  ;(window as any).GHHostelsHaptics = {
    isAvailable: true,
    light:   () => Haptics.impact({ style: ImpactStyle.Light  }).catch(() => undefined),
    medium:  () => Haptics.impact({ style: ImpactStyle.Medium }).catch(() => undefined),
    heavy:   () => Haptics.impact({ style: ImpactStyle.Heavy  }).catch(() => undefined),
    success: () => Haptics.notification({ type: NotificationType.Success }).catch(() => undefined),
    warning: () => Haptics.notification({ type: NotificationType.Warning }).catch(() => undefined),
    error:   () => Haptics.notification({ type: NotificationType.Error   }).catch(() => undefined),
  }
}
