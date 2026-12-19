import { FOUNDING_SEATS, PRICE_LOCK_MONTHS, STANDARD_TRIAL_DAYS, type TrialOffer } from '@/lib/founding-offer'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import {
  BedDouble, Shield, Check, ArrowRight, Minus,
  CreditCard, Users, Globe,
  BarChart3, Bot,
  Wrench, ClipboardList,
} from 'lucide-react'

import { PricingPlans, type Plan } from '@/components/public/pricing-plans'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { PageHero } from '@/components/marketplace/page-hero'
import { CONTACT_EMAIL, SITE_URL } from '@/lib/brand'
import { DEFAULT_SHARE_IMAGE, jsonLd, ORGANIZATION_ID, ORGANIZATION_LD } from '@/lib/seo'

/* ──────────────────────────────────────────────────────────────────────────────
   BEDDILO FOR OWNERS — Property management SaaS pitch for hostel and
   hotel owners/operators.
   Split out from the consumer-facing marketplace homepage (app/page.tsx) so
   guests land on a search-first experience and owners get a dedicated,
   linkable advertising page for the management system.
   Same "Studio" design as the homepage: the slanted violet-to-peach band
   for the headline, a white pitch panel with the trial, the real owner
   dashboard in a lilac frame, framed cards, the plum band for the
   comparison and the violet owners' card to close. Violet for actions,
   Plum text, peach only as the owners' accent with Plum text.
   ────────────────────────────────────────────────────────────────────────── */


/** Search-engine copy for the hostel page (/for-owners) and the hotel page
 *  (/for-owners/hotels). Titles stay under 60 characters and descriptions
 *  under 155, so Google shows them whole. */
const OWNER_COPY = {
  hostel: {
    path: '/for-owners',
    title: 'Hostel Management Software in Ghana — Beddilo',
    description:
      'Run your hostel on Beddilo: bookings, MoMo and card payments, GRA-ready accounting, payroll and an occupant portal. Free trial, no card needed.',
    shareTitle: 'Beddilo for hostel owners',
    shareDescription:
      'Bookings, MoMo payments, GRA-ready accounting, payroll and an occupant portal: one system for Ghana’s hostels.',
    keywords: [
      'hostel management software Ghana',
      'hostel management system Ghana',
      'student hostel booking system',
      'hostel software Accra',
      'Paystack hostel payments',
      'MoMo hostel rent',
      'student accommodation software Ghana',
    ],
  },
  hotel: {
    path: '/for-owners/hotels',
    title: 'Hotel & Guest House Management Software Ghana',
    description:
      'Run your hotel or guest house on Beddilo: online bookings, MoMo and card payments, GRA-ready accounting and a guest portal. Free trial, no card needed.',
    shareTitle: 'Beddilo for hotel and guest house owners',
    shareDescription:
      'Online bookings, MoMo payments, GRA-ready accounting and a guest portal: one system for Ghana’s hotels and guest houses.',
    keywords: [
      'hotel management software Ghana',
      'guest house management software Ghana',
      'hotel booking system Ghana',
      'hotel software Accra',
      'Paystack hotel payments',
    ],
  },
} as const

export function ownersMetadata(isHotel: boolean): Metadata {
  const c = OWNER_COPY[isHotel ? 'hotel' : 'hostel']
  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: c.title },
    description: c.description,
    keywords: [...c.keywords],
    alternates: { canonical: `${SITE_URL}${c.path}` },
    openGraph: {
      type: 'website',
      locale: 'en_GH',
      url: `${SITE_URL}${c.path}`,
      siteName: 'Beddilo',
      title: c.shareTitle,
      description: c.shareDescription,
      images: [DEFAULT_SHARE_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title: c.shareTitle,
      description: c.shareDescription,
      images: [DEFAULT_SHARE_IMAGE],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
    category: 'business',
  }
}


/* ── Content ──────────────────────────────────────────────────── */

type FeatureGroup = 'run' | 'money' | 'yours'
type Feature = { icon: typeof BedDouble; title: string; desc: string; group: FeatureGroup }

/** The nine features in three groups, so the page reads as a story rather than a grid of identical cards. */
const GROUPS: Array<{ id: FeatureGroup; title: string }> = [
  { id: 'run', title: 'Run the property' },
  { id: 'money', title: 'Get paid and stay compliant' },
  { id: 'yours', title: 'Make it yours' },
]

const HOSTEL_FEATURES: Feature[] = [
  {
    icon: BedDouble,
    title: 'Room & booking engine',
    desc: 'Gantt calendar, drag-to-extend stays, split payments, walk-in kiosk mode. From single rooms to 500-bed dormitories.',
    group: 'run',
  },
  {
    icon: CreditCard,
    title: 'MoMo & card payments',
    desc: 'Native Paystack integration. Accept MTN, Vodafone, AirtelTigo MoMo, cards, bank transfers — auto-reconciled to the ledger.',
    group: 'money',
  },
  {
    icon: BarChart3,
    title: 'GRA-compliant accounting',
    desc: 'Double-entry ledger, chart of accounts, trial balance, P&L, VAT/NHIL/GETFund support. Audit-ready from day one.',
    group: 'money',
  },
  {
    icon: Users,
    title: 'Staff payroll & shifts',
    desc: 'QR clock-in, shift scheduling, SSNIT / PAYE / Tier-2 deductions, automated payslip generation. SSNIT-ready exports.',
    group: 'money',
  },
  {
    icon: Globe,
    title: 'Your brand, your domain',
    desc: 'Custom domain (app.yourhostel.com), your logo, your colours. Occupant and staff portals that feel like your own product.',
    group: 'yours',
  },
  {
    icon: Bot,
    title: 'AI assistant in Twi & English',
    desc: '"How many rooms are free this weekend?" — Ask in plain English or Twi and get instant answers from your data.',
    group: 'yours',
  },
  {
    icon: Wrench,
    title: 'Maintenance & housekeeping',
    desc: 'Work orders, preventive schedules, meter readings, photo evidence, housekeeping task board — track every issue to close.',
    group: 'run',
  },
  {
    icon: ClipboardList,
    title: 'Occupant portal',
    desc: 'Residents see balance, upload deposit drafts, submit maintenance requests, view receipts. Less queue at the front desk.',
    group: 'run',
  },
  {
    icon: Shield,
    title: 'Your data kept separate',
    desc: 'Each property’s data is walled off from every other property’s, sent over encrypted connections and stored with established cloud providers (Supabase and Vercel).',
    group: 'yours',
  },
]

const HOTEL_FEATURES: Feature[] = [
  {
    icon: BedDouble,
    title: 'Reservations & front desk',
    desc: 'Calendar view, walk-in check-in, split payments, room holds. From boutique guesthouses to full-service hotels.',
    group: 'run',
  },
  {
    icon: CreditCard,
    title: 'MoMo & card payments',
    desc: 'Native Paystack integration. Accept MTN, Vodafone, AirtelTigo MoMo, cards, bank transfers — auto-reconciled to the ledger.',
    group: 'money',
  },
  {
    icon: BarChart3,
    title: 'GRA-compliant accounting',
    desc: 'Double-entry ledger, chart of accounts, trial balance, P&L, VAT/NHIL/GETFund support. Audit-ready from day one.',
    group: 'money',
  },
  {
    icon: Users,
    title: 'Staff payroll & shifts',
    desc: 'QR clock-in, shift scheduling, SSNIT / PAYE / Tier-2 deductions, automated payslip generation. SSNIT-ready exports.',
    group: 'money',
  },
  {
    icon: Globe,
    title: 'Your brand, your domain',
    desc: 'Custom domain (app.yourhotel.com), your logo, your colours. Guest and staff portals that feel like your own product.',
    group: 'yours',
  },
  {
    icon: Bot,
    title: 'AI assistant in Twi & English',
    desc: '"How many rooms are free this weekend?" — Ask in plain English or Twi and get instant answers from your data.',
    group: 'yours',
  },
  {
    icon: Wrench,
    title: 'Maintenance & housekeeping',
    desc: 'Work orders, preventive schedules, meter readings, photo evidence, housekeeping task board — track every issue to close.',
    group: 'run',
  },
  {
    icon: ClipboardList,
    title: 'Guest self-service portal',
    desc: 'Guests see their balance, view receipts, and submit requests from their phone. Less queue at the front desk.',
    group: 'run',
  },
  {
    icon: Shield,
    title: 'Your data kept separate',
    desc: 'Each property’s data is walled off from every other property’s, sent over encrypted connections and stored with established cloud providers (Supabase and Vercel).',
    group: 'yours',
  },
]

/**
 * Numbers here (price, features list) are duplicated from
 * lib/platform-plans.ts's PLAN_DEFS — pre-existing drift for the hostel
 * plans (not introduced here), extended the same way for hotel's. Hotel
 * prices are placeholders, approved 2026-09-25 pending real market data —
 * keep in sync with lib/platform-plans.ts if either changes.
 */
const HOSTEL_PLANS: Plan[] = [
  {
    name: 'Starter',
    slug: 'starter',
    price: '800',
    interval: '/month',
    desc: 'For hostels up to 50 rooms',
    features: [
      'Up to 50 rooms',
      'Online bookings + Paystack MoMo/card',
      'Invoices & digital receipts',
      'Occupant portal',
      'Email support',
    ],
    cta: 'Subscribe',
    highlight: false,
  },
  {
    name: 'Growth',
    slug: 'growth',
    price: '1,000',
    interval: '/month',
    desc: 'Unlimited rooms, payroll, multi-property',
    features: [
      'Unlimited rooms',
      'Staff payroll (SSNIT/PAYE)',
      'Full double-entry accounting',
      'Multi-property portfolio view',
      'Email support',
    ],
    cta: 'Subscribe',
    highlight: true,
  },
]

const HOTEL_PLANS: Plan[] = [
  {
    name: 'Hotel Starter',
    slug: 'hotel_starter',
    price: '1,200',
    interval: '/month',
    desc: 'For hotels up to 20 rooms',
    features: [
      'Up to 20 rooms',
      'Online bookings + Paystack MoMo/card',
      'Invoices & digital receipts',
      'Guest self-service portal',
      'Email support',
    ],
    cta: 'Subscribe',
    highlight: false,
  },
  {
    name: 'Hotel Growth',
    slug: 'hotel_growth',
    price: '1,600',
    interval: '/month',
    desc: 'Unlimited rooms, payroll, multi-property',
    features: [
      'Unlimited rooms',
      'Staff payroll (SSNIT/PAYE)',
      'Full double-entry accounting',
      'Multi-property portfolio view',
      'Email support',
    ],
    cta: 'Subscribe',
    highlight: true,
  },
]

type Faq = { q: string; a: string }

/** The trial answer says what a signup gets today (founding offer or not). */
function withTrialAnswer(faqs: Faq[], offer: TrialOffer): Faq[] {
  const a = offer.founding
    ? `${offer.trialDays} days for the first ${FOUNDING_SEATS} owners under our founding owner offer (${offer.seatsLeft} places left), with free setup and your plan price held for ${PRICE_LOCK_MONTHS} months after the trial. After that it is ${STANDARD_TRIAL_DAYS} days. Every Growth plan feature, no credit card required, and your data is kept when you upgrade.`
    : `${STANDARD_TRIAL_DAYS} days with full Growth plan features. No credit card required. Your data is preserved when you upgrade — nothing migrates or is lost.`
  return faqs.map((f) => (f.q === 'How long is the free trial?' ? { ...f, a } : f))
}

const HOSTEL_FAQS: Faq[] = [
  {
    q: 'How long is the free trial?',
    a: '30 days with full Growth plan features. No credit card required. Your data is preserved when you upgrade — nothing migrates or is lost.',
  },
  {
    q: 'Can I use my own domain like app.myhostel.com?',
    a: 'Yes. Add a custom domain in Settings and we issue SSL automatically. Occupants and staff log in via your subdomain, so the experience feels like your own product.',
  },
  {
    q: 'Do you support Mobile Money?',
    a: 'Yes — we integrate natively with Paystack to accept MTN MoMo, Vodafone Cash, AirtelTigo Money, Visa, Mastercard, and bank transfers. Payments are auto-reconciled to the accounting ledger and booking balance.',
  },
  {
    q: 'Is the accounting GRA-compliant?',
    a: 'Yes. Double-entry accounting with chart of accounts, VAT/NHIL/GETFund/COVID-19 levy support, and export-ready trial balance, P&L, and balance sheet — designed against the GRA filing checklist.',
  },
  {
    q: 'How is my data secured?',
    a: 'Each hostel is fully isolated using Postgres row-level security, data travels over encrypted HTTPS connections, and changes are recorded in an audit log. Hosted on Supabase + Vercel.',
  },
  {
    q: 'Can I manage multiple hostels?',
    a: 'The Growth plan includes a portfolio view that lets you manage multiple properties from a single dashboard — consolidated occupancy, revenue, and financials across every site.',
  },
  {
    q: 'Will it work in Accra, Kumasi, Cape Coast, Tamale?',
    a: 'Yes. Beddilo supports hostels across Ghana, with MoMo, GRA and SSNIT built in. Hostels around University of Ghana (Legon), KNUST, UCC, UEW, UDS, UMaT, Ashesi, GIMPA, Central University and private hostels nationwide are supported.',
  },
  {
    q: 'What happens when my trial ends?',
    a: "Your account switches to a limited mode: your public listing stays up, you can still view bookings and edit room prices, and everything else unlocks when you pick a plan. Your data isn't removed when the trial ends.",
  },
  {
    q: 'Can I import my existing data?',
    a: 'Yes. Beddilo has self-serve CSV import for rooms, occupants and bookings, so you can bring existing records across yourself and check a preview before anything is saved.',
  },
]

const HOTEL_FAQS: Faq[] = [
  {
    q: 'How long is the free trial?',
    a: '30 days with full Growth plan features. No credit card required. Your data is preserved when you upgrade — nothing migrates or is lost.',
  },
  {
    q: 'Can I use my own domain like app.myhotel.com?',
    a: 'Yes. Add a custom domain in Settings and we issue SSL automatically. Guests and staff log in via your subdomain, so the experience feels like your own product.',
  },
  {
    q: 'Do you support Mobile Money?',
    a: 'Yes — we integrate natively with Paystack to accept MTN MoMo, Vodafone Cash, AirtelTigo Money, Visa, Mastercard, and bank transfers. Payments are auto-reconciled to the accounting ledger and booking balance.',
  },
  {
    q: 'Is the accounting GRA-compliant?',
    a: 'Yes. Double-entry accounting with chart of accounts, VAT/NHIL/GETFund/COVID-19 levy support, and export-ready trial balance, P&L, and balance sheet — designed against the GRA filing checklist.',
  },
  {
    q: 'How is my data secured?',
    a: 'Each hotel is fully isolated using Postgres row-level security, data travels over encrypted HTTPS connections, and changes are recorded in an audit log. Hosted on Supabase + Vercel.',
  },
  {
    q: 'Can I manage multiple hotels?',
    a: 'The Growth plan includes a portfolio view that lets you manage multiple properties from a single dashboard — consolidated occupancy, revenue, and financials across every site.',
  },
  {
    q: 'Is this built for hotels, or adapted from a hostel product?',
    a: "It's the same platform as our hostel product, with hotel-appropriate defaults — nightly billing, guest terminology, no academic fields cluttering your guest records.",
  },
  {
    q: 'What happens when my trial ends?',
    a: "Your account switches to a limited mode: your public listing stays up, you can still view bookings and edit room prices, and everything else unlocks when you pick a plan. Your data isn't removed when the trial ends.",
  },
  {
    q: 'Can I import my existing data?',
    a: 'Yes. Beddilo has self-serve CSV import for rooms, guests and bookings, so you can bring existing records across yourself and check a preview before anything is saved.',
  },
]

/** What the free trial includes — each point is stated in the FAQ below. */
const TRIAL_POINTS = [
  'Full Growth plan features',
  'Import existing records from CSV',
  'Your data is kept when you upgrade',
  'Your listing stays up after the trial',
]

type CompareValue = boolean | 'manual' | 'partial'

const HOSTEL_COMPARISON: Array<{ label: string; spreadsheet: CompareValue; traditional: CompareValue; gh: CompareValue }> = [
  { label: 'Real-time occupancy view',  spreadsheet: false, traditional: false, gh: true },
  { label: 'MoMo & card payments',      spreadsheet: false, traditional: false, gh: true },
  { label: 'Auto-generated invoices',   spreadsheet: false, traditional: 'manual', gh: true },
  { label: 'GRA-compliant accounting',  spreadsheet: false, traditional: 'partial', gh: true },
  { label: 'Occupant self-service',     spreadsheet: false, traditional: false, gh: true },
  { label: 'Payroll with SSNIT and PAYE',     spreadsheet: 'manual', traditional: 'manual', gh: true },
  { label: 'Multi-property portfolio',  spreadsheet: false, traditional: false, gh: true },
  { label: 'Works on phone',            spreadsheet: false, traditional: false, gh: true },
]

const HOTEL_COMPARISON: Array<{ label: string; spreadsheet: CompareValue; traditional: CompareValue; gh: CompareValue }> = [
  { label: 'Real-time room availability', spreadsheet: false, traditional: false, gh: true },
  { label: 'MoMo & card payments',        spreadsheet: false, traditional: false, gh: true },
  { label: 'Auto-generated invoices',     spreadsheet: false, traditional: 'manual', gh: true },
  { label: 'GRA-compliant accounting',    spreadsheet: false, traditional: 'partial', gh: true },
  { label: 'Guest self-service',          spreadsheet: false, traditional: false, gh: true },
  { label: 'Payroll with SSNIT and PAYE', spreadsheet: 'manual', traditional: 'manual', gh: true },
  { label: 'Multi-property portfolio',    spreadsheet: false, traditional: false, gh: true },
  { label: 'Works on phone',              spreadsheet: false, traditional: false, gh: true },
]

/* ── JSON-LD ──────────────────────────────────────────────────── */


/** Monthly subscription plans, with the billing period spelled out
 *  (UnitPriceSpecification per one month) rather than a bare price. */
function softwareLd(isHotel: boolean) {
  const c = OWNER_COPY[isHotel ? 'hotel' : 'hostel']
  const plans = isHotel ? HOTEL_PLANS : HOSTEL_PLANS
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Beddilo',
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: isHotel ? 'Hotel Management Software' : 'Hostel Management Software',
    operatingSystem: 'Web, Android, iOS',
    url: `${SITE_URL}${c.path}`,
    publisher: { '@id': ORGANIZATION_ID },
    description: c.description,
    offers: plans.map((p) => {
      const price = p.price.replace(/,/g, '')
      return {
        '@type': 'Offer',
        name: `${p.name} plan`,
        price,
        priceCurrency: 'GHS',
        description: p.desc,
        priceSpecification: {
          '@type': 'UnitPriceSpecification',
          price,
          priceCurrency: 'GHS',
          billingDuration: 'P1M',
          referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'MON' },
        },
      }
    }),
  }
}

function faqLd(isHotel: boolean, offer: TrialOffer) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: withTrialAnswer(isHotel ? HOTEL_FAQS : HOSTEL_FAQS, offer).map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  }
}

/* ─────────────────────────────────────────────────────────────── */

/** The owners' pitch: the hostel version at /for-owners, the hotel and
 *  guest house version at /for-owners/hotels. */
export function OwnersPage({ isHotel, offer }: { isHotel: boolean; offer: TrialOffer }) {

  const nounSingular    = isHotel ? 'hotel'  : 'hostel'
  const nounPlural      = isHotel ? 'hotels' : 'hostels'
  const guestNoun       = isHotel ? 'guest'  : 'occupant'
  const signupHref      = `/signup?plan=trial${isHotel ? '&type=hotel' : ''}`

  const FEATURES    = isHotel ? HOTEL_FEATURES    : HOSTEL_FEATURES
  const PLANS       = isHotel ? HOTEL_PLANS       : HOSTEL_PLANS
  const FAQS        = withTrialAnswer(isHotel ? HOTEL_FAQS : HOSTEL_FAQS, offer)
  const COMPARISON  = isHotel ? HOTEL_COMPARISON  : HOSTEL_COMPARISON

  return (
    <div className="min-h-screen bg-white text-bd-ink antialiased">
      {/* JSON-LD */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ORGANIZATION_LD) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(softwareLd(isHotel)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqLd(isHotel, offer)) }} />

      <MarketplaceNav />

      <main>
        {/* ── HERO — the slanted band carries the headline; the pitch and
               the trial sit on one white panel, then the real product ── */}
        <PageHero
          id="owners-heading"
          title={<>{isHotel ? 'Hotel' : 'Hostel'} management software built for Ghana</>}
          lead={
            <>
              <p className="max-w-2xl">
                Bookings, Mobile Money, accounting, payroll and the {guestNoun} portal in one
                dashboard, set up for how {nounPlural} in Ghana get paid, taxed and staffed.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link href={signupHref} className="bd-btn-peach bd-focus-on-dark">
                  Start {offer.trialDays}-day free trial
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a href="#pricing" className="hide-in-app bd-btn-on-dark bd-focus-on-dark">
                  See pricing
                </a>
              </div>
              <p className="mt-4 max-w-2xl text-[14px] text-white/85">
                {offer.founding ? (
                  <>
                    <Link href="/launch" className="bd-focus-on-dark rounded font-semibold text-white underline underline-offset-4">Founding owner offer</Link>: free for {offer.trialDays} days, free setup, and your price held for {PRICE_LOCK_MONTHS} months. {offer.seatsLeft} of {FOUNDING_SEATS} places left. No credit card needed.
                  </>
                ) : (
                  <>Free for {offer.trialDays} days. No credit card needed.</>
                )}
              </p>
            </>
          }
        >
          {/* The real owner dashboard (sample data), framed like a photo
              cover and riding up over the band's slanted edge. */}
          <figure>
            <div className="bd-float rounded-[28px] bg-white p-1.5 ring-1 ring-bd-ink/[0.06] sm:p-2.5">
              <div className="aspect-[1920/1040] overflow-hidden rounded-[22px] bg-bd-lilac ring-1 ring-bd-ink/[0.06]">
                <Image
                  src="/owner-dashboard-3.jpg"
                  alt="Beddilo owner dashboard showing occupancy, monthly revenue, pending bookings and recent bookings, with sample data"
                  width={1920}
                  height={1200}
                  className="h-full w-full object-cover object-top"
                  priority
                  sizes="(min-width: 1152px) 1088px, 100vw"
                />
              </div>
            </div>
            <figcaption className="mt-3 px-1 text-[13px] text-bd-slate">
              The owner dashboard, shown with sample data.
            </figcaption>
          </figure>
        </PageHero>

        {/* ── FEATURES ────────────────────────────────────────────── */}
        <section
          id="features"
          aria-labelledby="features-heading"
          className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 sm:py-24"
        >
          <div className="max-w-2xl px-1 sm:px-0">
            <h2 id="features-heading" className="bd-h2">
              Everything you need to run a {nounSingular}
            </h2>
            <p className="mt-3 text-[17px] leading-relaxed text-bd-slate">
              One login for the front desk, the accounts and your staff, with
              Ghana&apos;s payment rails and tax rules built in.
            </p>
          </div>
          <div className="mt-10 grid gap-x-12 gap-y-12 sm:mt-14 lg:grid-cols-3">
            {GROUPS.map((g) => (
              <div key={g.id}>
                <h3 className="border-b border-bd-ink/10 pb-3 font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">
                  {g.title}
                </h3>
                <ul className="mt-6 space-y-6">
                  {FEATURES.filter((f) => f.group === g.id).map((f) => (
                    <li key={f.title}>
                      <p className="flex items-center gap-2.5 text-[16px] font-semibold text-bd-ink">
                        <f.icon className="h-[18px] w-[18px] shrink-0 text-bd-violet" strokeWidth={2} aria-hidden="true" />
                        {f.title}
                      </p>
                      <p className="mt-1.5 text-[15px] leading-relaxed text-bd-slate">{f.desc}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* ── COMPARISON — the plum band with peach markers ──────── */}
        <section aria-labelledby="compare-heading" className="bg-bd-plum text-white">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:grid lg:grid-cols-[1fr_1.7fr] lg:gap-16">
            <div className="px-1 sm:px-0">
              <h2 id="compare-heading" className="font-display text-[28px] font-bold leading-[1.05] tracking-[-0.035em] text-white sm:text-[40px]">
                Why owners switch from spreadsheets
              </h2>
              <p className="mt-3 max-w-md text-[16px] leading-relaxed text-white/75">
                Spreadsheets and older desktop software leave payments, invoices and
                tax work to you. Beddilo handles them as part of every booking.
              </p>
              <Link href="/compare/spreadsheet" className="bd-btn-on-dark bd-focus-on-dark mt-6">
                Compare in detail <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div
              className="relative mt-10 lg:mt-0"
            >
              <div className="overflow-hidden rounded-[20px] ring-1 ring-white/15 sm:rounded-[24px]">
                <table className="w-full text-left text-[14px] sm:text-[15px]">
                  <thead>
                    <tr className="text-[13px] leading-tight sm:text-[14px]">
                      <th scope="col" className="px-3.5 py-4 font-semibold text-white/70 sm:px-5">Feature</th>
                      <th scope="col" className="w-[22%] bg-white/[0.08] px-2 py-4 text-center font-semibold text-white">
                        <span className="inline-flex items-center gap-2">
                          <span className="hidden h-2 w-4 shrink-0 rounded-full bg-bd-peach sm:block" aria-hidden="true" />
                          Beddilo
                        </span>
                      </th>
                      <th scope="col" className="w-[22%] px-2 py-4 text-center font-semibold text-white/70">Spreadsheets</th>
                      <th scope="col" className="w-[22%] px-2 py-4 text-center font-semibold text-white/70">Older software</th>
                    </tr>
                  </thead>
                  <tbody>
                    {COMPARISON.map((row) => (
                      <tr key={row.label} className="border-t border-white/10">
                        <th scope="row" className="px-3.5 py-3.5 font-normal leading-snug text-white/90 sm:px-5">{row.label}</th>
                        <td className="bg-white/[0.08] px-2 py-3.5 text-center"><CompareMark value={row.gh} highlight /></td>
                        <td className="px-2 py-3.5 text-center"><CompareMark value={row.spreadsheet} /></td>
                        <td className="px-2 py-3.5 text-center"><CompareMark value={row.traditional} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* ── PRICING ─────────────────────────────────────────────── */}
        <section
          id="pricing"
          aria-labelledby="pricing-heading"
          className="hide-in-app mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 sm:py-24"
        >
          <div className="max-w-2xl px-1 sm:px-0">
            <h2 id="pricing-heading" className="bd-h2">
              Simple pricing in cedis
            </h2>
            <p className="mt-3 text-[17px] leading-relaxed text-bd-slate">
              Start free and pick a plan when you&apos;re ready. No hidden charges,
              no per-{guestNoun} fees.
            </p>
          </div>

          <PricingPlans
            plans={PLANS}
            isHotel={isHotel}
            lead={
              <div className="bd-panel flex flex-col p-6 sm:col-span-2 sm:p-7 lg:col-span-1">
                <h3 className="bd-h3">Free trial</h3>
                <p className="mt-1 text-[14px] text-bd-slate">Every Growth feature for {offer.trialDays} days</p>
                <p className="mt-6 flex items-baseline gap-1">
                  <span className="text-[15px] font-medium text-bd-slate">GH₵</span>
                  <span className="font-display text-[44px] font-bold leading-none tracking-[-0.04em] tabular-nums text-bd-ink">0</span>
                </p>
                <p className="mt-2 min-h-[40px] text-[13px] text-bd-slate">No credit card needed</p>
                <ul className="mt-6 flex-1 space-y-3">
                  {TRIAL_POINTS.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-[15px] text-bd-ink">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-bd-ink" strokeWidth={2.5} aria-hidden="true" />
                      {point}
                    </li>
                  ))}
                </ul>
                <Link href={signupHref} className="bd-btn-peach bd-focus mt-8">
                  Start free trial
                </Link>
              </div>
            }
          />
        </section>

        {/* ── FAQ ─────────────────────────────────────────────────── */}
        <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24 lg:grid lg:grid-cols-[1fr_1.7fr] lg:gap-16">
            <div className="px-1 sm:px-0">
              <h2 id="faq-heading" className="bd-h2">
                Frequently asked questions
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-bd-slate">
                Something else on your mind? Email{' '}
                <a href={`mailto:${CONTACT_EMAIL.sales}`} className="bd-focus whitespace-nowrap rounded font-semibold text-bd-violet underline decoration-bd-violet/30 underline-offset-4 hover:decoration-bd-violet">
                  {CONTACT_EMAIL.sales}
                </a>
                .
              </p>
            </div>
            <div className="mt-8 border-t border-bd-ink/10 lg:mt-0">
              {FAQS.map((faq) => (
                <details key={faq.q} className="bd-accordion">
                  <summary className="bd-focus rounded-md">{faq.q}</summary>
                  <p className="bd-accordion-body pr-8">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── CLOSING CTA — the homepage's violet owners card ────── */}
        <section aria-labelledby="cta-heading" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
          <div className="relative overflow-hidden rounded-[28px] bg-bd-violet p-7 text-white sm:p-12 lg:flex lg:items-center lg:justify-between lg:gap-12">
            <div className="relative max-w-xl">
              <h2 id="cta-heading" className="font-display text-[28px] font-bold leading-[1.05] tracking-[-0.035em] text-white sm:text-[40px]">
                Try Beddilo free for {offer.trialDays} days
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-white/80 sm:text-[17px]">
                Every Growth feature, no credit card needed. Your listing stays up
                after the trial.
              </p>
            </div>
            <div className="relative mt-7 flex flex-col gap-3 sm:flex-row lg:mt-0 lg:shrink-0">
              <Link href={signupHref} className="bd-btn-peach bd-focus-on-dark">
                Start free trial <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a href={`mailto:${CONTACT_EMAIL.sales}`} className="bd-btn-on-dark bd-focus-on-dark">
                Talk to sales
              </a>
            </div>
          </div>
        </section>
      </main>

      <MarketplaceFooter />
    </div>
  )
}

/* ── Helpers ──────────────────────────────────────────────────── */

/** One cell of the comparison table, on the plum band. */
function CompareMark({ value, highlight }: { value: CompareValue; highlight?: boolean }) {
  if (value === true) {
    return (
      <>
        <Check
          className={`mx-auto h-5 w-5 ${highlight ? 'text-bd-peach' : 'text-white/60'}`}
          strokeWidth={2.5}
          aria-hidden="true"
        />
        <span className="sr-only">Yes</span>
      </>
    )
  }
  if (value === 'manual') return <span className="text-[14px] text-white/70">Manual</span>
  if (value === 'partial') return <span className="text-[14px] text-white/70">Partial</span>
  return (
    <>
      <Minus className="mx-auto h-4 w-4 text-white/35" aria-hidden="true" />
      <span className="sr-only">No</span>
    </>
  )
}
