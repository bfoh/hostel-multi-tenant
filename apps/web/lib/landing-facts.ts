/**
 * The words of a marketplace landing page (/hostels/winneba, /hotels), built
 * only from the listings it shows: how many there are, what they cost and
 * where else to look. Nothing here is invented, so the page stays true as
 * listings come and go. Titles follow how people in Ghana search ("hostels
 * in Winneba and their prices").
 */
import type { StayKind } from '@/lib/browse-paths'
import { formatGHSPrice } from '@/lib/utils'

export const KIND_NOUN: Record<StayKind, { one: string; many: string; title: string; plain: string }> = {
  all: { one: 'place to stay', many: 'places to stay', title: 'Places to stay', plain: 'places to stay' },
  hostel: { one: 'hostel', many: 'hostels', title: 'Student hostels', plain: 'hostels' },
  hotel: { one: 'hotel', many: 'hotels', title: 'Hotels', plain: 'hotels' },
  apartment: { one: 'apartment', many: 'apartments', title: 'Apartments', plain: 'apartments' },
}

/** Lowest advertised price for each way of billing, most common first:
 *  a semester hostel and a nightly guest house are never averaged. */
export function priceSummary(listings: Array<{ from_rate: number; from_rate_unit: string }>): Array<{ unit: string; from: number; count: number }> {
  const byUnit = new Map<string, { unit: string; from: number; count: number }>()
  for (const l of listings) {
    if (!l.from_rate_unit || !(l.from_rate > 0)) continue
    const entry = byUnit.get(l.from_rate_unit)
    if (entry) { entry.count += 1; entry.from = Math.min(entry.from, l.from_rate) }
    else byUnit.set(l.from_rate_unit, { unit: l.from_rate_unit, from: l.from_rate, count: 1 })
  }
  return [...byUnit.values()].sort((a, b) => b.count - a.count || a.from - b.from)
}

/** "from GH₵3,500 per semester" or "from GH₵3,500 per semester and GH₵350 per night". */
export function pricePhrase(summary: ReturnType<typeof priceSummary>): string | null {
  if (summary.length === 0) return null
  const parts = summary.slice(0, 2).map((p) => `${formatGHSPrice(p.from)} per ${p.unit}`)
  return `from ${parts.join(' and ')}`
}

/** The page's <title>, without the brand. */
export function landingTitle(kind: StayKind, place: string | null): string {
  const where = place ?? 'Ghana'
  switch (kind) {
    case 'hostel': return `Hostels in ${where} and their prices`
    case 'hotel': return `Hotels in ${where}: rooms and prices`
    case 'apartment': return `Apartments in ${where}: short stays & prices`
    // Under 60 characters with " — Beddilo" even for "Greater Accra".
    default: return `Hostels, hotels & apartments in ${where}`
  }
}

/** Longest meta description Google shows whole. */
export const DESCRIPTION_MAX = 155

/** The meta description: count, lowest prices and how booking works. */
export function landingDescription(kind: StayKind, place: string | null, count: number, prices: string | null): string {
  const noun = KIND_NOUN[kind]
  const where = place ?? 'Ghana'
  if (count === 0) return `Search hostels, hotels and apartments across Ghana and book directly with the property.`
  const what = (withPrices: boolean) =>
    `${count} ${count === 1 ? noun.one : noun.many} in ${where}${withPrices && prices ? `, ${prices}` : ''}`
  // Google shows about 155 characters; the longest form that fits wins.
  const options = [
    `Compare ${what(true)}. See rooms, photos and prices, then book directly with the property and pay by MoMo or card.`,
    `Compare ${what(true)}. Book directly with the property and pay by MoMo or card.`,
    `Compare ${what(false)}. See rooms and prices, then book directly with the property and pay by MoMo or card.`,
  ]
  return options.find((d) => d.length <= DESCRIPTION_MAX) ?? options[options.length - 1]
}

/** Questions a visitor to the page asks, answered from its listings. */
export function landingFaqs(kind: StayKind, place: string | null, count: number, summary: ReturnType<typeof priceSummary>, cheapest: { name: string } | null): Array<{ q: string; a: string }> {
  const noun = KIND_NOUN[kind]
  const where = place ?? 'Ghana'
  const faqs: Array<{ q: string; a: string }> = []

  if (summary.length > 0) {
    const lines = summary.map((p) => `${formatGHSPrice(p.from)} per ${p.unit}${summary.length > 1 ? ` (${p.count} ${p.count === 1 ? noun.one : noun.many} billed by the ${p.unit})` : ''}`)
    faqs.push({
      q: `How much ${kind === 'all' ? 'does a place to stay' : `do ${noun.plain}`} in ${where} cost?`,
      a: `On Beddilo, ${noun.plain} in ${where} start at ${lines.join('; ')}.${cheapest ? ` The lowest listed price right now is at ${cheapest.name}.` : ''} Each property sets its own prices by room type; open a listing to see every room and what it costs.`,
    })
  }

  faqs.push({
    q: `How many ${noun.plain} in ${where} can I book on Beddilo?`,
    a: `${count} ${count === 1 ? noun.one : noun.many} in ${where} ${count === 1 ? 'is' : 'are'} listed on Beddilo now. More are added as owners join.`,
  })

  faqs.push({
    q: `How do I book ${kind === 'hostel' ? 'a hostel' : kind === 'hotel' ? 'a hotel' : kind === 'apartment' ? 'an apartment' : 'a stay'} in ${where}?`,
    a: `Open a listing, pick a room and book it there: your booking goes straight to the property, with no booking fee from Beddilo. You pay with Mobile Money, card or bank transfer through Paystack, or on arrival where the property offers it.`,
  })

  return faqs
}
