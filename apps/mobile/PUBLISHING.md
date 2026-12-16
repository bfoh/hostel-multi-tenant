# Publishing the Beddilo app

The app is `com.beddilo.app` on both stores. It is a native shell (Capacitor 8)
around the live web app at https://app.gh-hostels.com, plus native extras: Face
ID / fingerprint lock, push notifications, the native camera, haptics, deep links
and an offline screen. Most changes to screens ship with the website and need no
store update. Rebuild and resubmit the app only when something in `apps/mobile`
changes.

## Before either store

1. **Privacy policy.** https://gh-hostels.com/privacy still contains bracketed
   placeholders such as `[LEGAL ENTITY NAME]` and `[PRIVACY CONTACT EMAIL]`.
   Both stores review this page, so fill them in first.
2. **The review account (done).** Reviewers sign in as `appreview@gh-hostels.com`.
   The password is in `~/beddilo-signing/review-account.txt`, not in the repo. It
   owns "Beddilo Demo Hostel", which is hidden from the marketplace and has SMS
   and email turned off. It holds 12 rooms, 9 bookings, payments and 2
   maintenance requests; the residents' phone numbers are fake. A second login,
   `appreview-resident@gh-hostels.com`, opens the resident portal as Efua
   Asante (room A-103, part-paid). Both passwords are in the same file. Give
   both to Play's "App access" and App Store Connect's "Sign-in information".
3. **Push notifications.** These work on Android now. iPhone push needs one
   more key from Apple; see [Push](#push-notifications).

## Store listing text (both stores)

- **Name:** Beddilo: Hotels & Hostels
- **Subtitle (App Store, 30 characters max):** Book stays across Ghana
- **Short description (Play, 80 characters max):** Hostels, hotels & apartments
  in Ghana, booked direct with the property.
- **Category:** Travel & Local (Play) / Travel (App Store)
- **Full description:**

> Find a place to stay anywhere in Ghana: student hostels, hotels and apartments.
> Search by town or property name, compare rooms and prices, and book directly
> with the property. Pay by mobile money or card through Paystack.
>
> Staying somewhere already? Your resident portal is in the app: pay rent, see
> invoices and receipts, report a maintenance issue with a photo, read notices and
> message the property.
>
> Run a property? See today's occupancy, revenue and outstanding balances, check
> bookings and manage your listing from your phone. Lock the app with your
> fingerprint or face.

- **Privacy policy URL:** https://gh-hostels.com/privacy
- **Account deletion URL (Play):** https://gh-hostels.com/account/delete
- **Graphics:** see `store/`
  - `play-icon-512.png`
  - `play-feature-1024x500.png`
  - `play-screenshots/` (1080 × 1920)
  - `appstore-screenshots/` (1290 × 2796, the 6.9″ iPhone size)

## Google Play

The signed release bundle is
`~/Desktop/beddilo/beddilo-app-release/beddilo-1.0.0-1.aab`.

1. **Create the app.** In Play Console → **Create app**:
   - name Beddilo;
   - English;
   - App;
   - Free;
   - tick both declarations.
2. **Set up the app (Dashboard → "Set up your app").**
   - **App access:** "All or some functionality is restricted", then add the
     review account.
   - **Ads:** No.
   - **Content rating:** complete the questionnaire. There is no violence, sexual
     content or gambling; users can talk to each other (messages between residents
     and their property).
   - **Target audience:** 18 and over.
   - **Data safety:**
     - Data collected: name, email, phone number, purchase history (bookings and
       payments), photos (only ones the user uploads), and device IDs (push token).
     - Purpose: app functionality and account management.
     - Data is encrypted in transit.
     - Users can ask for deletion, at https://gh-hostels.com/account/delete.
     - No data is sold or shared for advertising.
   - **Government app / Financial features / Health:** No.
3. **Run the closed test.** New personal developer accounts must run a closed test
   with at least 12 testers for 14 days before going to Production.
   1. Go to Testing → Closed testing → Create track.
   2. Add testers by email list.
   3. Upload the `.aab`, then roll out.
   4. Testers join with the opt-in link and keep the app installed for the 14 days.
4. **Apply for production.** After 14 days, apply for production access from the
   Dashboard, then Production → Create release with the same or a newer `.aab`.

**App signing.** Accept "Play App Signing" when you first upload. Google keeps the
real app-signing key. The key on this Mac is only the *upload key*:

- `~/beddilo-signing/beddilo-upload.jks`
- its password is in `~/beddilo-signing/keystore.properties`

**Back both up** somewhere safe, such as a password manager. Don't commit them. If
they are ever lost, Google can reset the upload key (Play Console → App integrity),
but it takes a few days.

### Building a new Android release

```bash
cd apps/mobile
# 1. bump versionCode (+1 every upload) and versionName in android/app/build.gradle
#    and APP_VERSION in src/config.ts
export JAVA_HOME=~/Library/Java/JavaVirtualMachines/jdk-21.0.13.1+2/Contents/Home
cp ~/beddilo-signing/keystore.properties android/   # once per clone
npm run bundle:android
# → android/app/build/outputs/bundle/release/app-release.aab
```

### App Links (Beddilo links open in the app)

From 1.0.1, links to listings, search, a property's book/visit/check-in/order
pages and the resident portal open in the app when it is installed (intent
filter in `android/app/src/main/AndroidManifest.xml`). Android confirms this
against `https://gh-hostels.com/.well-known/assetlinks.json`, served by
`apps/web/app/.well-known/assetlinks.json/route.ts`. That file must list the
SHA-256 of **both** keys:

- the **Play app signing key**: Play Console → Test and release → App integrity
  → App signing → "App signing key certificate" (Play-installed copies)
- the **upload key** (already in the file; sideloaded release builds)

If a link still opens in the browser on a phone that has the app, check
Settings → Apps → Beddilo → Open by default → "Supported web addresses", or
run `adb shell pm get-app-links com.beddilo.app` (every host should say
`verified`).

## App Store (iPhone)

What you need first:

- an Apple Developer Program membership ($99/year) at developer.apple.com;
- **Xcode 27 or newer** for uploads from April 2027 (Xcode 26 until then).
  No local copy is needed: the **iOS** GitHub Actions workflow
  (`.github/workflows/ios.yml`) builds on GitHub's `xcode-27` Mac runner.

Steps:

1. **Create the app record.** In App Store Connect → Apps → **+** → New App:
   - iOS;
   - name "Beddilo: Hotels & Hostels";
   - bundle ID `com.beddilo.app` (register it under Certificates, Identifiers &
     Profiles first, with the Push Notifications capability);
   - SKU `beddilo-ios`.
2. **Build and upload (GitHub Actions).**
   1. Find the Team ID: developer.apple.com → Account → Membership details.
   2. Create an API key: App Store Connect → Users and Access → Integrations →
      App Store Connect API → Team Keys → **+**, access **Admin** (Xcode cloud
      signing needs it). Download the `.p8` once, and note the Key ID and the
      Issuer ID.
   3. Add four repository secrets (GitHub → Settings → Secrets and variables →
      Actions): `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (the
      whole text of the `.p8`, including the BEGIN/END lines).
   4. Actions → **iOS** → Run workflow → tick **upload**. The build appears in
      App Store Connect → TestFlight after 10–30 minutes of processing. Each run
      gets its own build number (100 + run number); the version shown to users
      is `MARKETING_VERSION` in the Xcode project.

   Without a GitHub run, from a Mac with Xcode 27: `npm run sync`,
   `npm run open:ios`, choose the team under Signing & Capabilities, then
   Product → Archive → Distribute App → App Store Connect.
3. **Fill in the listing.**
   - Use the text above and the screenshots in `store/appstore-screenshots/`.
   - Age rating: answer "None" to everything except "Unrestricted web access".
     Answer **No** to that as well: the app only opens Beddilo pages.
   - App Privacy: the same answers as Play's Data safety, with "Data linked to you:
     contact info, purchases, user content, identifiers"; no tracking.
   - Sign-in information: the review account.
4. **Write the review notes.** Paste this:

> Beddilo is a marketplace for hostels, hotels and apartments in Ghana. Guests
> book and pay the property for their stay (a physical accommodation service,
> guideline 3.1.3(e)), so payments use Paystack. Property owners' Beddilo
> subscriptions are not offered or sold in the app: owners see their current plan
> only. The app adds native features to our web platform: a Face ID / Touch ID lock
> for signed-in users, push notifications for bookings and messages, the native
> camera for maintenance and receipt photos, haptics, and an offline screen.
> Accounts can be deleted in-app: Profile or More → Delete account.

5. **Submit for review.** Use TestFlight first if you want to try it on your own
   iPhone.

## Push notifications

Push goes through Firebase Cloud Messaging for both platforms (the server sends
with `apps/web/lib/push/native.ts`).

**Done:**

- Firebase project `beddilo-app` ("Beddilo", free Spark plan), with an Android
  app and an iOS app, both `com.beddilo.app`.
- `android/app/google-services.json` and `ios/App/App/GoogleService-Info.plist`
  are in the repo. They identify the app and aren't secret.
- The server key is `~/beddilo-signing/firebase-admin-beddilo-app.json`. It is
  secret: keep it out of the repo and back it up with the signing key.
- Vercel production has `FCM_PROJECT_ID` and `FCM_SERVICE_ACCOUNT_JSON`.
- Tested on Android: signing in registers the phone, the notification arrives
  with the Beddilo icon, and tapping it opens the page it links to, even when
  Android had closed the app.

**Still to do for iPhone** (needs the Apple Developer membership):

1. In the Apple Developer site → Keys → **+**, choose Apple Push Notifications
   service (APNs), then download the `.p8` file (it can be downloaded only once).
2. In Firebase → Project settings → Cloud Messaging → Apple app configuration,
   upload it with its Key ID and your Team ID.
3. When archiving, check that Signing & Capabilities lists Push Notifications.
   `App.entitlements` says `development`; Xcode switches it to production
   when it exports the App Store build.

## How the shell works (for developers)

- `capacitor.config.ts` holds:
  - the app ID and name;
  - the live URL;
  - the hosts that stay inside the app (Beddilo and Paystack checkout);
  - the offline page;
  - the `BeddiloApp/1.0` user-agent tag the website uses to recognise the app.
- `src/*.ts` are bundled to `www/main.js` (`npm run build`).
  - The website itself is remote, so the native code injects `main.js` into every
    page: `MainActivity.java` on Android and `MainViewController` in
    `SceneDelegate.swift` on iOS.
  - Some parts run on every page: camera and haptics bridges, link and push-tap
    listeners, and status-bar icon contrast.
  - Others run once per launch: the biometric lock, push registration, and
    sending owners to `/owner-mobile` and staff to `/staff-mobile`.
- `npm run icons` redraws every icon and splash from the Beddilo mark.
- On the website, `lib/native/in-app.ts` hides Beddilo plans, prices and subscribe
  buttons inside the app; store rules forbid selling them outside the stores'
  billing.
