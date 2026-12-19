import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Beddilo native shell (Android + iOS).
 *
 * The app is a native wrapper around the live web app: the WebView loads
 * https://app.gh-hostels.com (the multi-tenant host that resolves the
 * property from the signed-in user, see apps/web/middleware.ts) and the
 * shell adds the native parts — biometric lock, push, camera, haptics,
 * deep links, status-bar colour, an offline screen.
 *
 * www/ (built by `npm run build`) holds only what the shell itself ships:
 * main.js (injected into every page by MainActivity / MainViewController),
 * index.html (blank boot page) and offline.html (shown when the site
 * can't be reached).
 */
const config: CapacitorConfig = {
  appId: 'com.beddilo.app',
  appName: 'Beddilo',
  webDir: 'www',
  // Lets the web app tell it's inside the native app (hides "install the
  // app" prompts, uses the native camera) without guessing from the UA.
  appendUserAgent: 'BeddiloApp/1.0',
  server: {
    // Cold launch lands on `/`: the marketplace for guests who aren't signed
    // in; signed-in users are redirected by the web app and by main.ts's
    // routeByRole() (owners → /owner-mobile, staff → /staff-mobile,
    // residents → /occupant-portal).
    url: 'https://app.gh-hostels.com/',
    cleartext: false,
    androidScheme: 'https',
    errorPath: 'offline.html',
    // Every Beddilo host stays inside the app (property sites live on
    // <slug>.gh-hostels.com, and on beddilo.com after the domain move), and
    // so does Paystack's checkout, so a guest
    // who pays comes back to the booking in the app instead of a browser.
    // Anything else (WhatsApp, maps, tel:, mailto:) opens outside the app.
    allowNavigation: [
      'gh-hostels.com',
      '*.gh-hostels.com',
      'beddilo.com',
      '*.beddilo.com',
      'checkout.paystack.com',
      '*.paystack.com',
      '*.paystack.co',
    ],
  },
  ios: {
    // Web pages handle their own safe-area padding (viewportFit: 'cover'
    // in apps/web/app/layout.tsx). 'always' stacked a second native inset.
    contentInset: 'never',
    backgroundColor: '#ffffff',
    // Disables the long-press link preview, which looks out of place in an app.
    allowsLinkPreview: false,
  },
  android: {
    backgroundColor: '#ffffff',
  },
  plugins: {
    SplashScreen: {
      // main.ts hides it as soon as the first page is ready (after the
      // biometric lock is in place). The 6 s auto-hide is only a safety net
      // for pages main.js can't reach, such as the offline screen.
      launchAutoHide: true,
      launchShowDuration: 6000,
      launchFadeOutDuration: 200,
      backgroundColor: '#ffffff',
      androidSplashResourceName: 'splash',
      showSpinner: false,
      splashFullScreen: false,
      splashImmersive: false,
    },
    SystemBars: {
      // Edge-to-edge: on current Android WebViews env(safe-area-inset-*)
      // gets real values (pages already pad with it); older WebViews get
      // native padding. main.ts picks light/dark status-bar icons per page.
      insetsHandling: 'native',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
}

export default config
