# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

The guest marketplace and property pages are responsive web. The Android/iOS app (apps/mobile) is a Capacitor shell around app.gh-hostels.com and stays `web`.

## Users

Guests, with equal weight (confirmed by the owner, December 2026):

- **Students** finding a hostel room or bed near campus for a semester or a year, usually on a phone, often with a parent paying.
- **Travellers** finding a hotel or guesthouse for a few nights.
- **Short-let renters** finding an apartment for weeks or months.

Secondary: **property owners and managers** (hostels, hotels, apartments) who list their place and run bookings, rooms, residents and payments from the Beddilo dashboard. On guest pages they get one strong section and the "For property owners" link; guests lead (confirmed).

## Product Purpose

Beddilo is a marketplace and property-management system for stays in Ghana. Guests search every listed property, compare rooms and prices, and book directly with the property. Properties run their whole operation on the same system, so what the marketplace shows is their live inventory.

Success on the homepage: more visitors reach a listing and start a booking (measured by the anonymous funnel at /admin/marketplace: home_view → results_view → listing_view → book_view → booking_submitted → paid), and more owners start listing.

## Positioning

Every kind of stay in Ghana, booked directly with the property. Ghanaian competitors list student hostels only; Beddilo lists hostels, hotels and apartments together, and its availability comes from the property's own booking system rather than a reseller's copy.

## Operating Context

- Most guests arrive on a phone, often on mobile data; pages must be light.
- Payment is MoMo or card through Paystack, or pay at the property where it allows.
- Prices are in cedis and billed per night, per month or per semester depending on the property.
- Owners get a 30-day free trial with no card; a listing stays up after the trial.

## Capabilities and Constraints

- Search by name and town, filter by kind of stay; results, listing pages and a booking flow exist.
- Inventory is small: in December 2026, 6 public listings (5 student hostels in Accra, Madina, Kumasi and Winneba; 1 hotel; 0 apartments). Layouts must look intentional with 0, 1 or 6 listings in a vertical and scale to hundreds.
- Production domain is gh-hostels.com, moving to beddilo.com behind a switch.
- Privacy policy promises no analytics cookies.

## Brand Commitments

Name, pronunciation (bed-DEE-lo), voice, logo, colour and type are set in the repository-root DESIGN.md (the Beddilo brand guide) and are binding. No kind of stay is the default in copy.

## Evidence on Hand

- Real today: listings with names, towns, room types, prices and live beds-available counts.
- Coming, to be designed for but hidden until real (confirmed): guest reviews the owner will collect; booking counts from the database once worth showing; quotes from property owners for the owners section.
- Photos: owners will be pushed to upload property photos (confirmed). Until then, listings have none; design a good no-photo state. Licensed photos of Ghanaian places live in public/explore/ with credits.
- Do not invent counts, ratings, reviews, quotes or urgency.

## Product Principles

1. Prove with live inventory, not adjectives.
2. All three kinds of stay are first-class; no vertical is the default.
3. Calm about money: clear prices, no fake urgency.
4. Light and fast on a phone over mobile data.
5. Guests first; owners invited, never the headline.

## Accessibility & Inclusion

WCAG 2.2 AA. Current homepage scores 100 on Lighthouse accessibility; keep it there. Many users are on low-end Android phones.
