# Beddilo mobile app (`com.beddilo.app`)

Capacitor 8 native shell (Android + iOS) around the live web app at
https://app.gh-hostels.com, with a biometric lock, push, native camera,
haptics, deep links and an offline screen. **Publishing steps: [PUBLISHING.md](PUBLISHING.md).**

## Setup

```bash
npm install            # from the repo root (npm workspaces)
cd apps/mobile
npm run sync           # build www/ (main.js, offline page) + cap sync
```

- Android: JDK 21 and the Android SDK (platform 36). Point `JAVA_HOME` at the
  JDK; `android/local.properties` holds `sdk.dir`.
- iOS: Xcode (26+ to upload to the App Store), CocoaPods.

## Run

```bash
npm run android        # device or emulator
npm run ios            # simulator
npm run open:android   # Android Studio
npm run open:ios       # Xcode (ios/App/App.xcworkspace)
```

## What's where

- `capacitor.config.ts` — app ID, live URL, hosts kept in the app, offline page, user-agent tag
- `src/main.ts` — runs in every page (bridges, listeners, status-bar contrast) and once per launch (biometric lock, push registration, role routing)
- `src/offline.html` — shown when the site can't be reached
- `scripts/build-www.mjs` — bundles `src/` into `www/`
- `scripts/make-icons.mjs` — draws every launcher icon, splash and notification icon from the Beddilo mark (`npm run icons`)
- `android/app/src/main/java/com/beddilo/app/MainActivity.java`, `ios/App/App/SceneDelegate.swift` — inject `main.js` into the remote pages
- `store/` — store icon, feature graphic and screenshots
