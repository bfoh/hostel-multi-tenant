# Measuring the marketplace

How to tell whether the redesign works, using `/admin/marketplace`. Read with [baseline-2026-12.md](baseline-2026-12.md), which holds the starting numbers.

Everything here is anonymous by design: no cookies, no browser storage, no IP address, no visitor or session id, and no web addresses (privacy policy, section 9). So every rate is a **ratio of totals**, not the share of the same people who moved on. That is enough to see a change; it can't follow one visitor through the funnel.

## What is measured

| Event | When | Fields kept |
|---|---|---|
| `home_view` | Homepage shown | kind of stay, device class, referring site |
| `results_view` | Search results shown | kind of stay, whether a phrase was typed (not the phrase), town, result count, page |
| `listing_view` | Property page shown | property, device, referring site |
| `book_view` | A property's booking page shown | property, device, referring site |
| `booking_submitted` | Booking form sent | property, pay online or on arrival |
| `web_vital` (migration 153) | Once per metric per page load, from the visitor's browser | metric (LCP, INP or CLS), value, Google's rating, page type (home, browse, listing, book), how the page was reached, release |

Bookings created and paid come from the `bookings` table (source `website`). They include bookings made on a property's own booking page, not only those that came through the marketplace.

Page speed is credited to the page the visitor **landed on**. A visitor who opens the homepage and then moves to search results inside the app counts toward the homepage's speed, since the browser loaded only the homepage. Safari and Firefox report LCP and INP only partly, so the speed numbers lean toward Chrome on Android, which is most of the traffic in Ghana anyway.

## The targets

| Target | Where on the dashboard | How it's worked out |
|---|---|---|
| Visitors search: **60 or more searches per 100 homepage visits** | "Searches per 100 homepage visits" | First-page search results that came from a typed place or name, or a chosen town, divided by homepage visits. It can pass 100, because people search again on the results page. |
| **More booking starts** | "Booking forms opened", with the change on the previous period of the same length | `book_view` totals, this period against the one before |
| **Main content in under 2 s** on phones | "Homepage main content on phones" and the speed table | 75th percentile of LCP on phones. Google's own "good" limit is 2.5 s; the plan aims lower. |
| INP and CLS stay good | Speed table | 75th percentile at or under 200 ms and 0.1 |

Two cautions:

- **The listings-first homepage lets people skip search.** A visitor can open a property straight from the homepage cards, so a search rate under 60 isn't a failure if property-page views per homepage visit rise. Read the two together.
- **Small numbers.** The speed table shows pass or fail only from 30 page loads per page and device. Under about 100 homepage visits a week, week-to-week changes in the rates are mostly noise; compare 30-day periods.

## Getting a real before and after

The counts (migration 152) and the redesign are on the same branch. If they ship together, there is no "before" for the redesign, only a starting point for later changes. Two ways to deploy:

1. **Baseline first (recommended if you want to know whether the redesign helped).** Deploy up to commit `be4d24b` first: the robots.txt fix and the counts, on the old pages. Apply migration 152, wait 2 to 4 weeks, write the numbers into the baseline file, then deploy the rest. The cost is 2 to 4 more weeks of the old homepage. Google can crawl the site from day one, but `/browse` and property pages stay out of the index until the rest ships (they carry `noindex` until commit `e38e5fd`).
2. **Ship everything now.** Search visibility and the redesign arrive at once. Treat the first 30 days as the baseline for the next round of changes. Lighthouse lab numbers are the only before and after for the redesign itself.

Either way, apply migrations 152 and 153 with the deploy, and resubmit the sitemap in Google Search Console.

## Field data from Google

Google's own field data (CrUX, shown in PageSpeed Insights and Search Console's Core Web Vitals report) appears only once a site has enough Chrome visitors. On 15 Dec 2026 it couldn't be checked: the keyless PageSpeed API quota was used up, and a site at this traffic most likely has none yet. Treat missing CrUX data as unknown, not as passing. Until it appears, the dashboard's own speed table is the field evidence.

## When to A/B test

The plan suggested testing the search button text, the trust bar and the headline. It isn't worth it at today's traffic. These are the visits a test needs for an even chance of detecting a real change (5% significance, 80% power, two versions):

| Change to detect | Visits per version | Total |
|---|---|---|
| Search rate 40% → 50% | 385 homepage visits | 770 |
| Search rate 40% → 45% | 1,531 | 3,062 |
| Booking starts 5% → 7.5% of visits | 1,468 | 2,936 |
| Booking starts 5% → 6% of visits | 8,155 | 16,310 |

So a bold homepage change (headline, search layout) can be tested once the homepage gets roughly 800 visits a month. A small change to booking rates needs tens of thousands of visits. Until then, ship changes one at a time and compare 30-day periods.

Without ids, a test can't keep one visitor in one version across visits. It can show a version per page view and record the version on the event that view leads to, for example a hidden field in the homepage search form that comes through on the `results_view` event. That fits outcomes on the next page (searching), not outcomes days later (booking).

## Checking that it works after deploying

1. Open the homepage on a phone, tap something, then switch apps.
2. On `/admin/marketplace`, the speed table should show one homepage load each for LCP, INP and CLS.
3. Crawlers and audit tools (Lighthouse, PageSpeed) are not counted, so running them doesn't move the numbers.
