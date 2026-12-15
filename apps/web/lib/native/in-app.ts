import { headers } from 'next/headers'

/**
 * The Beddilo Android/iOS app appends this to the WebView's user agent
 * (apps/mobile/capacitor.config.ts → appendUserAgent).
 */
export const IN_APP_USER_AGENT = 'BeddiloApp/'

export function isInAppUserAgent(ua: string | null | undefined): boolean {
  return !!ua && ua.includes(IN_APP_USER_AGENT)
}

/**
 * True when the request comes from the Beddilo mobile app.
 *
 * Inside the app, owners don't see Beddilo's own plans, prices or
 * "subscribe" buttons: Apple (3.1.1) and Google Play (Payments policy)
 * only allow selling a digital subscription in an app through their own
 * billing. Owners manage their plan on the website; guests paying a
 * property for a stay is a real-world service and stays in the app.
 * Pages without server access hide such parts with the `hide-in-app`
 * class (globals.css), keyed off the `in-app` class on <html>.
 */
export async function isNativeApp(): Promise<boolean> {
  return isInAppUserAgent((await headers()).get('user-agent'))
}
