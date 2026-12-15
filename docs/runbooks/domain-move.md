# Moving the platform from gh-hostels.com to beddilo.com

The code is ready for the move: every host decision, tenant lookup and redirect follows three settings. Nothing changes until they are set. This runbook is the order to do things in so nobody loses a booking, a payment or a sign-in.

How it behaves once switched (see "Moving the platform to a new domain" in `apps/web/lib/tenant/host-classification.ts`):

- Every address on gh-hostels.com is treated as its counterpart on beddilo.com. For example, `unity.hostels.gh-hostels.com` resolves the same property as `unity.hostels.beddilo.com`.
- Browsers get a permanent (308) redirect to the same page and query on beddilo.com.
- **Not redirected:** `app.gh-hostels.com`, because installed mobile apps are locked to it, and anything under `/api`, because Paystack, webhooks, the scheduled jobs and the mobile app call those addresses directly.
- Properties' own custom domains are not affected.

## Before the switch

1. **Buy the domain.** Register beddilo.com, and ideally beddilo.co and beddilo.app. Turn on auto-renew and the registrar lock. Keep gh-hostels.com registered and renewing for at least two years; old links, printed QR codes and installed apps depend on it.
2. **Vercel domains.** In the project, add `beddilo.com`, `www.beddilo.com`, `app.beddilo.com`, `hostels.beddilo.com`, `hotels.beddilo.com` and the wildcards `*.beddilo.com`, `*.hostels.beddilo.com` and `*.hotels.beddilo.com`. Wildcards need the domain on Vercel's nameservers. Leave every gh-hostels.com domain in place.
3. **Email sending.** Verify `updates.beddilo.com` (or your chosen sending subdomain) in Brevo with SPF, DKIM and DMARC records. Don't change `BREVO_FROM_EMAIL` until the records check out.
4. **Mailboxes.** Create hello@, support@ and sales@beddilo.com (forwarding to the current inboxes is fine).
5. **Supabase Auth.** Under Authentication, then URL Configuration, add redirect URLs for `https://beddilo.com/**`, `https://*.beddilo.com/**`, `https://*.hostels.beddilo.com/**` and `https://*.hotels.beddilo.com/**`. Keep the gh-hostels.com entries. Don't change the Site URL yet.
6. **Search Console.** Add and verify a Domain property for beddilo.com.

## The switch

Do this at a quiet hour; it's one redeploy.

1. In Vercel, Settings, then Environment Variables, for Production:
   - `APP_DOMAIN=beddilo.com`
   - `NEXT_PUBLIC_APP_DOMAIN=beddilo.com`
   - `NEXT_PUBLIC_LEGACY_APP_DOMAINS=gh-hostels.com`
   - `NEXT_PUBLIC_APP_URL=https://beddilo.com`
2. Redeploy production. `NEXT_PUBLIC_` values are built into the pages, so a redeploy is required.
3. In Supabase Auth, set the Site URL to `https://beddilo.com`.

## Check straight after

```bash
curl -sI https://gh-hostels.com/browse?type=hotel | grep -iE '^HTTP|location'     # 308 → https://beddilo.com/browse?type=hotel
curl -sI https://abrempong.hostels.gh-hostels.com/book | grep -iE '^HTTP|location' # 308 → https://abrempong.hostels.beddilo.com/book
curl -sI https://app.gh-hostels.com/ | grep -iE '^HTTP'                            # not a 308: the mobile host stays
curl -s  https://beddilo.com/robots.txt                                            # Allow: /, sitemap on beddilo.com
curl -s  https://beddilo.com/sitemap.xml | head                                    # marketplace pages and listings
```

Then by hand:

- Open the Beddilo app on a phone that already has it installed; sign in and open the dashboard.
- Make a test booking on beddilo.com and pay with a Paystack test card; check it reaches the dashboard.
- Sign up a test owner on beddilo.com and finish onboarding.
- Open `/admin/marketplace`; the counts should keep growing.

## After the switch

- **Search Console:** in the gh-hostels.com property, use Settings, then Change of address, pointing to beddilo.com, and submit `https://beddilo.com/sitemap.xml` in the new property.
- **Paystack:** update the webhook and callback URLs to beddilo.com. The old ones keep working, since `/api` isn't redirected.
- **Scheduled jobs:** in Supabase Vault, update `booking_holds_sweep_url` and `webhook_deliveries_url` to beddilo.com (see the two cron runbooks). The old addresses keep working in the meantime.
- **Email:** once the Brevo domain is verified, set `BREVO_FROM_EMAIL=no-reply@updates.beddilo.com`. Once the mailboxes receive mail, set `NEXT_PUBLIC_CONTACT_EMAIL_DOMAIN=beddilo.com` and redeploy. Contact addresses on the site then change.
- **Mobile app:** in the next release, change `https://app.gh-hostels.com` to `https://app.beddilo.com` in `apps/mobile/capacitor.config.ts` and `apps/mobile/src/{main,push,theming,deep-links}.ts`, plus any associated-domain or app-link settings in the iOS and Android projects. Old builds keep working on app.gh-hostels.com.
- **Social profiles:** `SOCIAL_PROFILES` in `apps/web/lib/brand.ts` lists the Twitter and LinkedIn pages shown to search engines. Point them at the Beddilo accounts once those exist, or remove any that don't.
- **Printed material:** QR codes and flyers with gh-hostels.com addresses keep working through the redirect; reprint at the next natural opportunity.

## What visitors notice

- Anyone signed in on gh-hostels.com signs in once more on beddilo.com, because sessions belong to one domain.
- A sign-up confirmation email sent from the old domain just before the switch may fail to finish sign-in on the new one. Resending it fixes that.

## Undo

Set `APP_DOMAIN`, `NEXT_PUBLIC_APP_DOMAIN` and `NEXT_PUBLIC_APP_URL` back to gh-hostels.com, remove `NEXT_PUBLIC_LEGACY_APP_DOMAINS`, set the Supabase Site URL back, and redeploy. Browsers that cached a 308 for a page will keep going to beddilo.com, so keep the beddilo.com domains attached in Vercel either way.
