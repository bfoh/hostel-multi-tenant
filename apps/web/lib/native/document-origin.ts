/**
 * The phone apps open Beddilo's own addresses inside themselves, where a PDF
 * or CSV can't be shown or saved. This address belongs to the same deployment
 * but isn't on the apps' list, so they hand it to the phone's browser
 * (Chrome, Safari), which shows, saves and shares files.
 */
export const DOCUMENT_ORIGIN = process.env.NEXT_PUBLIC_DOCUMENT_ORIGIN ?? 'https://gh-hostels.vercel.app'

type CapacitorGlobal = { isNativePlatform?: () => boolean; getPlatform?: () => string }

function capacitor(): CapacitorGlobal | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as { Capacitor?: CapacitorGlobal }).Capacitor
}

/** True inside the Beddilo iPhone or Android app. */
export function isNativeApp(): boolean {
  return !!capacitor()?.isNativePlatform?.()
}

/** True inside the Beddilo Android app. */
export function isAndroidApp(): boolean {
  return isNativeApp() && capacitor()?.getPlatform?.() === 'android'
}
