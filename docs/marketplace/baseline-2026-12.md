# Marketplace baseline, December 2026

The starting point for the marketplace redesign. Every later change is judged against these numbers.

## Speed and quality (Lighthouse 12.8, 15 Dec 2026)

Mobile emulation with simulated slow 4G, run against production.

**Homepage** (`gh-hostels.com/`)
- Performance 81, Accessibility 100, Best practices 100, SEO 69
- First content 1.1 s, main content (LCP) 3.7 s, interactive 4.8 s
- Total blocking time 360 ms, layout shift 0
- Page weight 1,002 KiB, of which about 421 KiB could be saved by serving images at the right size and format
- About 123 KiB of JavaScript is downloaded but unused
- The server's first response could be about 520 ms faster

**Search results** (`gh-hostels.com/browse`)
- Performance 84, Accessibility 98, Best practices 100, SEO 63
- First content 1.0 s, main content (LCP) 3.7 s, interactive 3.7 s
- Total blocking time 260 ms, layout shift 0, page weight 549 KiB
- Listing titles skip a heading level (h3 straight after h1)

On both pages the main content is a line of text, so its 3.7 s comes from render-blocking work, not image loading.

## Search engines

- `robots.txt` on the marketplace said `Disallow: /`, telling every search engine to skip the whole site. This is why SEO scored 63 to 69.
- The sitemap listed only `/book` and no property pages.
- Both are fixed on the `feat/marketplace-overhaul` branch (they now use the same domain check as middleware). After deploying, resubmit the sitemap in Google Search Console.

## Conversion

There was no measurement before this branch. Migration 152 adds anonymous counts of homepage visits, search results, property pages, booking forms opened and bookings submitted. The admin page `/admin/marketplace` shows these next to bookings created and paid through the public form.

The conversion baseline is the first 30 days of those counts after deploying. The counts and the redesign are on the same branch, so a true before-and-after needs the counts deployed first; [measurement.md](measurement.md#getting-a-real-before-and-after) sets out the two ways to deploy. Record the numbers here.

## Targets for the redesign

- Main content in under 2.0 s on phones, on every marketplace page: in the lab profile above, and at the 75th percentile for real visitors once the dashboard has 30 or more loads per page
- Performance score 90 or more, SEO 100, accessibility kept at 100
- 60 or more searches per 100 homepage visits (the dashboard's search rate; see [measurement.md](measurement.md) for why it is read together with property-page views)
- Booking forms opened per property page view, and bookings per form opened, both above the baseline

## After the redesign, in the lab (15 Dec 2026)

Lighthouse, mobile emulation, against a local production build of the branch with the six live listings (not production, so the server's response time is not comparable; robots.txt blocks `localhost`, which is the only SEO failure).

| Page | Performance | Accessibility | Best practices | LCP | Blocking time |
|---|---|---|---|---|---|
| Homepage | 93 | 100 | 100 | 0.9 s | 330 ms |
| Search results | 98 | 100 | 100 | 0.7 s | 150 ms |
| Property page | 99 | 100 | 100 | 0.8 s | 110 ms |
| Booking page | 87 | 100 | 100 | 0.6 s | 200 ms |

Blocking time varied by up to 3× between identical runs on the test machine; for decisions, use the median of three runs. Page weight fell from 1,002 KiB to about 510–540 KiB. Real-visitor speed is now recorded too (migration 153); see [measurement.md](measurement.md).
