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

The conversion baseline is the first 30 days of those counts after deploying. Record them here before the new homepage ships.

## Targets for the redesign

- Main content in under 2.0 s on the mobile profile above, on every marketplace page
- Performance score 90 or more, SEO 100, accessibility kept at 100
- More than 60% of homepage visits go on to see search results
- Booking forms opened per property page view, and bookings per form opened, both above the baseline
