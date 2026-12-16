'use client'

/**
 * Bridge to the native camera, installed on `window.GHHostelsCamera`
 * by the Capacitor mobile shell (apps/mobile/src/camera-bridge.ts).
 *
 * Browsers without the bridge get `{ isNative: false, takePhoto: noop }`
 * — callers should keep the existing <input type="file"> fallback.
 */

declare global {
  interface Window {
    GHHostelsCamera?: {
      isAvailable: boolean
      takePhoto(): Promise<{ dataUrl: string; format: string } | null>
    }
  }
}

/**
 * iOS builds up to 1.0.1 (103) lack NSPhotoLibraryAddUsageDescription, so
 * @capacitor/camera 8 rejects every call and the button does nothing. On iOS
 * the plain file input is just as good: the WebView offers Take Photo and
 * Photo Library itself, using the camera permission the app already has.
 */
function isIOSApp(): boolean {
  return (window as any).Capacitor?.getPlatform?.() === 'ios'
}

export function useNativeCamera() {
  const isNative = typeof window !== 'undefined' && !!window.GHHostelsCamera?.isAvailable && !isIOSApp()

  async function takePhoto(): Promise<File | null> {
    if (typeof window === 'undefined' || !window.GHHostelsCamera) return null
    const res = await window.GHHostelsCamera.takePhoto()
    if (!res?.dataUrl) return null
    const blob = await (await fetch(res.dataUrl)).blob()
    const ext = res.format || 'jpeg'
    return new File([blob], `photo-${Date.now()}.${ext}`, { type: blob.type || `image/${ext}` })
  }

  return { isNative, takePhoto }
}
