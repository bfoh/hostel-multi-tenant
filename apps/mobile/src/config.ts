/** The web app the shell loads (capacitor.config.ts server.url). */
export const PORTAL_BASE = 'https://app.gh-hostels.com'

/** Matches android versionName / iOS MARKETING_VERSION; sent with push tokens. */
export const APP_VERSION = '1.0.3'

/**
 * Set by the native code before main.js runs (MainActivity /
 * MainViewController). pushReady is true only when the build includes a
 * Firebase config — registering for push without one crashes Android and
 * yields tokens the server's FCM sender can't use on iOS.
 */
export interface BeddiloNativeInfo {
  pushReady: boolean
}

export function nativeInfo(): BeddiloNativeInfo {
  const info = (window as unknown as { BeddiloNative?: Partial<BeddiloNativeInfo> }).BeddiloNative
  return { pushReady: info?.pushReady === true }
}

/**
 * Beddilo's domains: gh-hostels.com, and beddilo.com, which the platform is
 * moving to. Both stay valid: links on either open in the app.
 */
export const BEDDILO_DOMAINS = ['gh-hostels.com', 'beddilo.com'] as const

/** Hosts that belong to Beddilo (the app host and property sites). */
export function isBeddiloHost(host: string): boolean {
  return BEDDILO_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`))
}
