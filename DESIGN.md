# Beddilo brand guide

This covers everything a guest or property owner sees in public: the marketplace, property booking pages, emails, the app store listing, ads and social posts. The property dashboard has its own system in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). A property's own booking page uses that property's colour and logo, with Beddilo in a supporting role.

The values here are the ones in the code. Colours live in `apps/web/app/globals.css` (`--bd-*`), fonts in `apps/web/app/layout.tsx`, and the logo in `apps/web/components/brand/beddilo-logo.tsx`. If the code and this guide disagree, fix one of them in the same change.

---

## 1. The name

**Beddilo**, said **bed-DEE-lo**, with the stress on the middle syllable.

- Write it as one word with a capital B: Beddilo. The logo is lowercase; text never is.
- Never: BedDilo, Bedilo, Beddillo, BEDDILO (except where a whole line is set in capitals), Beddilo's app (say "the Beddilo app").
- The name starts with what we help people find: a bed. Don't invent a meaning for the rest of it.
- The pronunciation cue is written **bed·DEE·lo**, with middle dots and the stressed syllable in capitals. Use it where people meet the name for the first time: the About section, the footer, press material, the app store description, and audio or video ads (say it, don't spell it). Don't repeat it on every page.
- One "d" is a common misspelling, and bedilo.com belongs to someone else. In audio and spoken ads, spell the address once: "beddilo dot com, b-e-d-d-i-l-o".

## 2. Who we talk to

Three kinds of guest, with equal weight:

- **Students** looking for a hostel room near campus for a semester or a year.
- **Travellers** looking for a hotel or guesthouse for a few nights.
- **Short-let renters** looking for an apartment for weeks or months.

Then **property owners and managers**, who list their place and run it with Beddilo. They get their own pages (for-owners, list-your-property). On guest pages they get one quiet invitation, never the headline.

No kind of stay is the default in copy. Say "stay" or "place to stay" when talking to everyone, and name the kind only when the reader has chosen one.

## 3. What we stand for

**Every kind of stay in Ghana, booked directly with the property.**

What makes Beddilo different, in order of importance:

1. **Hostels, hotels and apartments in one place.** Ghanaian competitors list student hostels only.
2. **Real availability.** Rooms show what is actually free, from the property's own system.
3. **Book directly with the property.** No middleman inventing prices; the property confirms the booking.
4. **Pay the way Ghana pays.** MoMo or card through Paystack, or pay on arrival where the property allows it.
5. **Made in Ghana**, priced in cedis, with place names spelled the way people say them.

Proof rule: **only claim what is true today and visible on the site.** No invented counts, reviews, ratings or "X people are looking at this". When there are real numbers (properties listed, bookings made, reviews), use them as numbers, not as adjectives. Trust breaks faster than it builds, especially for paying online.

## 4. Voice

Beddilo sounds like a well-travelled friend from Accra who knows every area and tells you straight.

- **Warm, not cute.** Friendly and calm. No exclamation marks in headings, no puns on "bed".
- **Plain.** Short sentences, everyday words. "Book" not "reserve your accommodation". "Room" not "unit".
- **Specific.** "GH₵ 4,500 a semester" beats "affordable". "10 minutes' walk to the KNUST main gate" beats "conveniently located".
- **Honest.** Say what happens next and what it costs. If something can go wrong (a hold expiring, a room going), say so kindly and early.
- **Calm about money.** No fear, no fake urgency, no countdown timers. People book with confidence, not pressure.
- **Local.** Cedis written as GH₵ with a space before the amount. Places spelled the way they appear on signs and in common use: Legon, Ayeduase, Kotei, Cape Coast, Osu, East Legon. British spelling.

Words we use:

- *stay* (the umbrella word), *property* (any hostel, hotel or apartment), *room*, *bed* (for shared hostel rooms)
- *book*, *booking*, *pay*, *check in*, *check out*
- *the property* (who you book with), *Beddilo* (the platform). Not "we" for something the property does.
- *you* for the guest. *Owner* or *manager* for property staff.

Words we don't use: world-class, seamless, revolutionary, hassle-free, unbeatable, best prices guaranteed (we don't set prices), premium (unless the property calls itself that), "hostel" as a word for every kind of stay.

Taglines in use:

- **Find your stay. Feel at home.** (page titles and link previews)
- **Find a place to stay in Ghana** (homepage headline)

## 5. Logo

The logo is a violet lowercase **b** beside the word **Beddilo**. The b's counter is a bed: a white slot with a peach pillow at the head. The b alone is the app icon. Supplied by the owner in December 2026 (`logo.png` at the repository root) and redrawn as vectors: the b from exact geometry, the letters traced from the original.

Colours: Beddilo Violet `#6240E3` (the b), Pillow Peach `#FDC58A` (the pillow), Plum `#221430` (the letters). They are the `--bd-violet`, `--bd-peach` and `--bd-plum` tokens.

Files:

- `public/logo.svg`: full logo, Plum letters, for light backgrounds
- `public/logo-light.svg`: full logo, white letters, for dark backgrounds
- `public/logo-mark.svg`: app icon, white b on a violet tile; `public/logo-mark-light.svg`: violet b on a white tile
- `public/icons/icon.svg` and the PNGs in `public/icons/`: app and home-screen icons (192, 512, maskable 512, Apple touch 180, notification badge 96)
- `public/icons/icon-small.svg`: small cut for 32 px and below (favicon, browser tab): a taller slot and no pillow, so the bed still reads
- `components/brand/beddilo-logo.tsx`: the same shapes as React components. `BeddiloWordmark` (the full logo; letters use `currentColor`), `BeddiloMark` (`tone="brand"` or `"light"`, `variant="small"` at 32 px and below), `BeddiloPronunciation` and `BeddiloSay`

Rules:

- **Colour:** the b is always violet with a white slot and a peach pillow, on any background. Letters are Plum on light backgrounds and white on dark ones. No gradients, outlines or shadows.
- **On photos:** only on a solid panel, never straight on the picture.
- **Clear space:** at least the width of the b's stem on every side.
- **Smallest size:** full logo 20 px tall; full app icon 33 px; below that, the small cut.
- **Don't** stretch it, rotate it, recolour the b, retype "Beddilo" in a font, or separate the pillow from the slot.
- **Pronunciation lockup:** the logo with bed·DEE·lo underneath. Use it where the cue belongs (section 1), not in the site header.

## 6. Colour

Built from the logo's three colours, on white pages so listings and photos lead. Ratios are WCAG contrast; body text needs 4.5:1, large text and icons 3:1. Approved by the owner in December 2026.

| Token | Hex | Role |
|---|---|---|
| `bd-violet` | #6240E3 | Beddilo Violet: every action (primary buttons, links, selected tabs and chips, the search button). White on violet 6.3:1; violet text on white 6.3:1 |
| `bd-ink` / `bd-plum` | #221430 | Plum: headings and body text, the dark footer. 17:1 on white |
| `bd-peach` | #FDC58A | Pillow Peach: warmth in small amounts (the owners' call to action, highlights). Plum text on peach 11:1 |
| `bd-lilac` | #F7F5FB | Lilac Mist: soft section backgrounds and photo covers that are still empty |
| `bd-slate` | #5B5266 | Secondary text. 7.4:1 on white |
| `bd-mist` | #F7F5FB | Soft panels on white pages (same as Lilac Mist) |
| `bd-success` | #0B7A3B | Beds-free green: live availability only. 5.6:1 on white |
| `bd-coral` | #EA806B | Small touches of warmth; text uses `bd-coral-700` |
| `bd-danger` | #B42318 | Errors. 6.6:1 on white |

Violet has a full scale in `globals.css` (`bd-violet-50` to `-950`; `-700` #4F2FC6 is hover); peach and lilac have tints.

Rules:

- **Peach is never text, and never takes violet or white text** (violet on peach is 4.4:1, below AA). Peach buttons use Plum text. For peach-coloured text on light, use `bd-peach-700` (#9A4F0E).
- **Violet means "you can press this".** Headings are Plum, not violet.
- Roughly: mostly white, Plum text, violet for every action, a little lilac, a spark of peach. A page that looks mostly violet is off-brand.
- Colour never carries meaning on its own: pair it with a word or icon (4 beds free, Fully booked).

## 7. Type

- **Lexend** (`font-display`), bold, for headings: round and friendly like the logo's letters, and easy to read on small phones. Page headline 32 px on phones and 46 px on wide screens, section headings 24 to 30 px, letter spacing −0.03em to −0.015em, line height 1.05 to 1.2.
- **Inter** (`font-sans`) for everything else: body 16 to 18 px with line height 1.5 to 1.6, labels and buttons 14 to 15 px semibold, captions 13 px at the smallest.
- Both include the cedi sign (₵). Check any new typeface for it before adopting it.
- Fonts are bundled with the site (`apps/web/app/fonts`, loaded with `next/font/local`), subset to Latin and Latin Extended, so builds never depend on Google Fonts.
- Shared public parts: the UI kit classes in `globals.css` (`bd-btn-*`, `bd-card`, `bd-panel`, `bd-chip`, `bd-input`, `bd-h1`–`bd-h3`), `PageHero` (the slanted band) and `SearchPanel`. New Beddilo-branded pages use these rather than their own buttons and cards.
- Form fields are at least 16 px, or phones zoom in on focus.
- Sentence case everywhere, including buttons and headings. No all-caps paragraphs.
- Prices use tabular figures (`tabular-nums`) so columns line up.

## 8. Shape, space and components

- **Radius:** pills, taken from the bed slot in the logo: fully round buttons, chips, filters and the search bar. 20 px on cards and photo covers. The selected chip can carry a small peach "pillow" as Beddilo's signature detail.
- **Touch targets:** at least 44 px tall; primary buttons 48 px.
- **Focus:** every interactive element uses `bd-focus` (violet ring) or `bd-focus-on-dark` (peach ring on dark). Never remove the outline.
- **Shadows:** barely there, used to lift the search box and menus, not to decorate cards.
- **Spacing:** generous. Sections breathe; content width stays at 72 rem (`max-w-6xl`) or less.
- **Stay cards:** one card everywhere a property is listed (homepage and search results, `components/marketplace/stay-card.tsx`): a white framed card (24 px corners, hairline ring, lifts on hover) with the cover first, then name, town, kind of stay and the starting price with its billing unit. Two across on phones, so four show in the first screen.
- **Availability:** said the same way on the property page and the booking page, from one rule (`roomTypeAvailability` in `apps/web/lib/listing-display.ts`): "2 beds available" in green for hostels, "Fully booked" in slate, said once, where the button would be. No red and no "only 1 left": we're calm about money and never fake urgency.

## 9. Photos and illustration

- **Property photos come only from the property.** We never show a stock or AI photo as if it were a real room.
- **No photos yet:** a property without photos gets a designed cover in one of four brand colourings (peach, lilac, violet or plum, picked from its slug so it keeps its colour): the logo's bed slot with the property's initials lying in it, or the owner's logo on a white tile; along the bottom, its room-type count and "No photos yet". A room without photos gets no picture box at all.
- **Place photos** (a campus, a beach, a street) are allowed for "kinds of stay" and town pages, always credited and never presented as a property.
- Show real rooms in daylight, real people only with their permission. No generic stock smiles.
- Illustration and Adinkra patterns are an accent, at low contrast, never behind text.

## 10. Accessibility

- WCAG 2.2 AA is the floor: contrast as above, labels on every field, alt text on every photo (or empty alt for decoration), and keyboard access for everything.
- Respect `prefers-reduced-motion`; nothing important depends on animation.
- Design for a mid-range Android phone on mobile data first, then scale up.
