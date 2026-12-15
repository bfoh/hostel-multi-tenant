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

The logo is a lowercase **beddilo** wordmark. Its "b" is an arched doorway with an amber bed inside: a place to come home to. The same "b" is the app icon.

Files:

- `public/logo.svg`: wordmark, Deep Teal letters, amber bed
- `public/logo-mark.svg` and `public/logo-mark-light.svg`: app icon on Deep Teal or ivory, for 33 px and up
- `public/icons/icon-small.svg`: simplified icon for 32 px and below (favicon, browser tab, notification badge). The bed becomes a single amber block so it stays readable.
- `components/brand/beddilo-logo.tsx`: the same shapes as React components. `BeddiloWordmark` (letters use `currentColor`), `BeddiloMark` (`variant="small"` at 32 px and below), `BeddiloPronunciation` (the bed·DEE·lo line) and `BeddiloSay` (wordmark and cue together, for use outside a link)

Rules:

- **Colour:** Deep Teal letters on white or ivory; ivory letters on Deep Teal. The bed is always amber. No other colours, gradients, outlines or shadows.
- **On photos:** only on a solid white, ivory or teal panel, never straight on the picture.
- **Clear space:** at least the height of the "o" on every side.
- **Smallest size:** wordmark 20 px tall (about 80 px wide); full app icon 33 px; below that, the small icon.
- **Don't** stretch it, rotate it, rebuild it in a font, swap the bed for another symbol, or set "Beddilo" in a font beside the wordmark as if it were a second logo.
- **Pronunciation lockup:** the wordmark with bed·DEE·lo underneath in Inter, slate. Use it where the cue belongs (section 1), not in the site header.

## 6. Colour

Three brand colours, with a warm neutral canvas. Ratios are WCAG contrast; body text needs 4.5:1, large text and icons 3:1.

| Token | Hex | Role |
|---|---|---|
| `bd-teal` | #173B42 | Deep Teal: brand colour, primary buttons, headings on light, dark bands. 12.1:1 on white |
| `bd-ivory` | #F7F2E9 | Warm Ivory: page canvas and hero backgrounds. Teal on ivory 10.8:1 |
| `bd-amber` | #F2B95A | Sunny Amber: the bed in the logo, the main call to action on teal. Teal text on amber 6.8:1 |
| `bd-coral` | #EA806B | Muted Coral: small touches of warmth (illustration, highlights), never text on light |
| `bd-ink` | #122429 | Body and heading text on white. 16:1 |
| `bd-slate` | #52646A | Secondary text. 6.2:1 on white, 5.6:1 on ivory |
| `bd-mist` | #F6F4F0 | Soft panels on white pages |
| `bd-success` | #1F7A55 | Confirmed, available. 5.3:1 on white |
| `bd-danger` | #B42318 | Errors. 6.6:1 on white |

Every brand colour has a tint scale in `globals.css` (`bd-teal-50` to `-950`, and so on).

Rules:

- **Amber is never text on a light background** (1.8:1 on white). For amber-coloured text on light, use `bd-amber-700` (#8A5A10, 5.9:1). For coral, use `bd-coral-700` (#A8452F, 5.9:1).
- **One amber button per screen.** Amber means "the main thing to do here". Elsewhere, primary buttons are teal.
- Mostly white and ivory, with teal for structure and amber as the spark. A page that looks mostly teal or mostly amber is off-brand.
- Colour never carries meaning on its own: pair it with a word or icon (Available, Fully booked).

## 7. Type

- **Plus Jakarta Sans** (`font-display`), bold, for headings: page headline 32 px on phones and 46 px on wide screens, section headings 24 to 30 px, letter spacing −0.02em to −0.015em, line height 1.1 to 1.2.
- **Inter** (`font-sans`) for everything else: body 16 to 18 px with line height 1.5 to 1.6, labels and buttons 14 to 15 px semibold, captions 13 px at the smallest.
- Form fields are at least 16 px, or phones zoom in on focus.
- Sentence case everywhere, including buttons and headings. No all-caps paragraphs.
- Prices use tabular figures (`tabular-nums`) so columns line up.

## 8. Shape, space and components

- **Radius:** 8 px (`rounded-lg`) for buttons and inputs, 12 to 16 px (`rounded-xl`, `rounded-2xl`) for cards and bands, fully round for tabs, chips and filters.
- **Touch targets:** at least 44 px tall; primary buttons 48 px.
- **Focus:** every interactive element uses `bd-focus` (teal ring) or `bd-focus-on-dark` (amber ring on teal). Never remove the outline.
- **Shadows:** barely there, used to lift the search box and menus, not to decorate cards.
- **Spacing:** generous. Sections breathe; content width stays at 72 rem (`max-w-6xl`) or less.
- **Stay cards:** one card everywhere a property is listed (homepage and search results, `components/marketplace/stay-card.tsx`): a 4:3 cover, then name and kind, town, and the starting price with its billing unit.
- **Availability:** said the same way on the property page and the booking page, from one rule (`roomTypeAvailability` in `apps/web/lib/listing-display.ts`): "2 beds available" in green for hostels, "Fully booked" in slate, said once, where the button would be. No red and no "only 1 left": we're calm about money and never fake urgency.

## 9. Photos and illustration

- **Property photos come only from the property.** We never show a stock or AI photo as if it were a real room.
- **No photos yet:** a property without photos gets a flat ivory cover with its initials large in teal (or its logo on a white tile), its kind and room-type count, and the words "No photos yet". A room without photos gets no picture box at all.
- **Place photos** (a campus, a beach, a street) are allowed for "kinds of stay" and town pages, always credited and never presented as a property.
- Show real rooms in daylight, real people only with their permission. No generic stock smiles.
- Illustration and Adinkra patterns are an accent, at low contrast, never behind text.

## 10. Accessibility

- WCAG 2.2 AA is the floor: contrast as above, labels on every field, alt text on every photo (or empty alt for decoration), and keyboard access for everything.
- Respect `prefers-reduced-motion`; nothing important depends on animation.
- Design for a mid-range Android phone on mobile data first, then scale up.
