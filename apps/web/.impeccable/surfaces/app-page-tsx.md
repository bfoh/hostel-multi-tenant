---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: []
---

# Marketplace homepage

Scope: `/` on the platform domain (app/page.tsx), phone first, desktop too.
Mode: Persuade.
Audience: guests looking for a student hostel, hotel or apartment in Ghana, equal weight; owners get one section lower down.
Job: get a visitor to a real listing or a search within seconds.
Proof: live listings only (names, towns, prices with billing unit, beds free for hostels). Review slot shows only when real featured reviews exist. No invented counts.
Constraints: no listing photos yet (owners will add them); bar set by Airbnb and Booking.com (user asked for familiar); search works without JavaScript.
Open decisions: booking-count line once the number is worth showing; owner quotes when collected.

## Direction contract

THESIS: Listings lead. On a phone the visitor sees a real property inside the first screen, under one search bar and four kind-of-stay tabs. Refuses the category's banner-plus-marketing-blocks homepage where listings start two screens down.

OWN-WORLD: Beddilo brand guide, unchanged: white ground, ink text, teal #173B42 for the search button, selected tab and no-photo initials, amber #F2B95A only on the owners' call to action, green #1F7A55 for beds free. Plus Jakarta Sans for headings, Inter for text, tabular figures for prices. Large 16px-radius photo cards; a property without photos gets a flat ivory #F7F2E9 cover with its initials large in teal (or its logo on a white tile), its kind and room-type count, and a plain "No photos yet" (changed from a teal cover in the homepage review fixes, commit 30ce755). The same cover is used on the homepage and /browse.

STORY: The visitor understands that every kind of stay in Ghana is here and booked directly with the property; believes it because the cards are real places with real prices and live beds free; then taps a card or searches by town or property name.

FIRST VIEWPORT: At 390x844: sticky nav (64px); a short heading (26px) "Places to stay in Ghana"; a full-width pill search (64px) reading "Where are you going?" / "Town or property name" with a round teal search button on the right; a row of four icon tabs (All, Hostels, Hotels, Apartments) with the selected one underlined in ink; then the first listing card's 4:3 cover begins by about y=360 with its beds-free badge. Primary action: the search submit; secondary: the first card.

FORM: Listings first (Airbnb-style), dealt card 2 of 3 in surface re-roll round 2, list position 2; seed:4096339ef3736ce9.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
