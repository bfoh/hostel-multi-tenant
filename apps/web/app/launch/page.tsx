import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight, BarChart3, BedDouble, CalendarClock, ClipboardList, CreditCard, Gift, Lock, Mail,
  MessageCircle, Search, Smartphone, Users, Wrench,
} from 'lucide-react'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { PageHero } from '@/components/marketplace/page-hero'
import { FOUNDER_WHATSAPP, FOUNDER_WHATSAPP_DISPLAY, SALES_WHATSAPP, SALES_WHATSAPP_DISPLAY, SITE_URL, salesWhatsAppUrl } from '@/lib/brand'
import { DEFAULT_SHARE_IMAGE, INDEX, jsonLd } from '@/lib/seo'
import {
  FOUNDING_SEATS, FOUNDING_TRIAL_DAYS, PRICE_LOCK_MONTHS, STANDARD_TRIAL_DAYS, getTrialOffer,
} from '@/lib/founding-offer'

/*
 * The launch page: what Beddilo is, for owners first, and the founding owner
 * offer while places last (migration 166 decides who gets one). Every claim
 * here is something the product does today; see /for-owners.
 */

const TITLE = 'Beddilo is here: run your property, get booked'
const DESCRIPTION = `Bookings, Mobile Money, receipts, accounts and staff in one place, plus a free listing on Beddilo. First ${FOUNDING_SEATS} owners: ${FOUNDING_TRIAL_DAYS} days free and free setup.`

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { absolute: `${TITLE} — Beddilo` },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/launch` },
  openGraph: { type: 'website', locale: 'en_GH', url: `${SITE_URL}/launch`, siteName: 'Beddilo', title: TITLE, description: DESCRIPTION, images: [DEFAULT_SHARE_IMAGE] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: [DEFAULT_SHARE_IMAGE] },
  robots: INDEX,
}

const SALES_EMAIL = 'hello@beddilo.com'

const REPLACES = [
  { icon: CalendarClock, title: 'Bookings without the notebook', body: 'Every room and bed on one calendar: who is in, who is due, what is free. Walk-ins, extensions and room moves in a few taps.' },
  { icon: CreditCard, title: 'MoMo without the screenshots', body: 'Guests pay by MTN, Telecel or AirtelTigo MoMo, card or bank transfer through Paystack, and each payment lands on the right booking.' },
  { icon: ClipboardList, title: 'Receipts without the receipt book', body: 'Invoices and receipts are made for every payment, and occupants see their balance and receipts in their own portal.' },
  { icon: BarChart3, title: 'Accounts without the spreadsheet', body: 'Income and expenses post to proper books: trial balance, profit and loss, and VAT, NHIL and GETFund support for GRA.' },
  { icon: Users, title: 'Staff without the paperwork', body: 'Roles for each staff member, shifts, QR clock-in and payslips with SSNIT and PAYE worked out.' },
  { icon: Wrench, title: 'Repairs that don’t get forgotten', body: 'Maintenance and housekeeping as tasks with photos, so every issue is tracked until it is fixed.' },
]

const STEPS = [
  { title: 'Sign up', body: 'Two minutes: your name, your property and its type. No card.' },
  { title: 'Send us your rooms', body: 'Room types, prices and how many beds. A photo of your price list is fine. We enter it for you.' },
  { title: 'Take bookings', body: 'Share your booking link, record payments and see your property listed on Beddilo.' },
]

const FAQS = [
  {
    q: 'What does it cost after the free trial?',
    a: `Hostels: Starter is GH₵800 a month (up to 50 rooms) and Growth GH₵1,000 a month. Hotels and guest houses: GH₵1,200 and GH₵1,600 a month. Founding owners keep the price of the plan they choose for ${PRICE_LOCK_MONTHS} months after the trial. You pick a plan only when you are ready.`,
  },
  {
    q: 'Do guests pay a booking fee?',
    a: 'No. Guests book with the property directly through Beddilo and pay no booking fee.',
  },
  {
    q: 'Do I need a computer?',
    a: 'No. Beddilo works in the browser on your phone, and on a laptop at the front desk if you have one.',
  },
  {
    q: 'I already list on Booking.com or Airbnb. Can I keep them?',
    a: 'Yes. Beddilo can share your room calendar with them by iCal, so a booking in one place blocks the room in the others.',
  },
  {
    q: 'What happens to my data if I stop?',
    a: 'It stays yours. You can export your bookings, payments and reports to Excel, CSV or PDF at any time.',
  },
]

export default async function LaunchPage() {
  const offer = await getTrialOffer()
  const signupHref = '/signup?plan=trial'
  const contactHref = SALES_WHATSAPP
    ? salesWhatsAppUrl('Hello Beddilo, I run a property and would like to know more about the founding owner offer.')
    : `mailto:${SALES_EMAIL}?subject=${encodeURIComponent('Founding owner offer')}`
  const contactLabel = SALES_WHATSAPP ? 'Ask us on WhatsApp' : 'Email us'
  const ContactIcon = SALES_WHATSAPP ? MessageCircle : Mail

  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  }

  return (
    <div className="relative min-h-screen bg-white text-bd-ink antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqLd) }} />
      <MarketplaceNav />

      <main>
        <PageHero
          id="launch-heading"
          eyebrow={offer.founding ? `Founding owner offer · ${offer.seatsLeft} of ${FOUNDING_SEATS} places left` : 'Now open across Ghana'}
          title="Run your property from your phone. Get booked on Beddilo."
          lead={
            <>
              <p className="max-w-2xl">
                Beddilo is the app hostels, hotels and apartments in Ghana use to manage bookings, Mobile Money,
                receipts, accounts and staff in one place, and the site where guests find and book them.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link href={signupHref} className="bd-btn-peach bd-focus-on-dark">
                  Start free for {offer.trialDays} days <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a href={contactHref} className="bd-btn-on-dark bd-focus-on-dark" {...(SALES_WHATSAPP ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                  <ContactIcon className="h-4 w-4" aria-hidden="true" /> {contactLabel}
                </a>
              </div>
            </>
          }
        >
          {/* The founding offer, on a white card riding over the band. */}
          <section aria-labelledby="offer-heading" className="rounded-[28px] bg-white p-5 shadow-[0_24px_60px_-28px_rgba(38,20,90,0.35)] ring-1 ring-bd-ink/[0.06] sm:p-8">
            {offer.founding ? (
              <>
                <h2 id="offer-heading" className="font-display text-[22px] font-bold tracking-[-0.025em] text-bd-ink sm:text-[28px]">
                  For our first {FOUNDING_SEATS} owners
                </h2>
                <ul className="mt-5 grid gap-4 sm:grid-cols-3 sm:gap-6">
                  {[
                    { icon: Gift, title: `${FOUNDING_TRIAL_DAYS} days free`, body: `Every Growth feature for three months, not ${STANDARD_TRIAL_DAYS} days. No card needed.` },
                    { icon: BedDouble, title: 'We set it up for you', body: 'Send us your rooms and prices and we enter them, so you start ready.' },
                    { icon: Lock, title: `Your price held ${PRICE_LOCK_MONTHS} months`, body: 'The plan price you choose stays the same for a year after your trial.' },
                  ].map((p) => (
                    <li key={p.title} className="flex gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-bd-lilac text-bd-violet">
                        <p.icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block font-display text-[17px] font-bold text-bd-ink">{p.title}</span>
                        <span className="mt-1 block text-[15px] leading-relaxed text-bd-slate">{p.body}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-5 text-[14px] text-bd-slate">
                  {offer.seatsLeft} of {FOUNDING_SEATS} places left. One place per property, in the order properties sign up. <Link href="/terms" className="bd-focus rounded underline underline-offset-4 hover:text-bd-ink">Terms</Link>
                </p>
              </>
            ) : (
              <>
                <h2 id="offer-heading" className="font-display text-[22px] font-bold tracking-[-0.025em] text-bd-ink sm:text-[28px]">
                  Free for {STANDARD_TRIAL_DAYS} days
                </h2>
                <p className="mt-2 text-[15px] leading-relaxed text-bd-slate">
                  All {FOUNDING_SEATS} founding owner places are taken. Every new property still gets every Growth feature free for {STANDARD_TRIAL_DAYS} days, no card needed.
                </p>
              </>
            )}
          </section>
        </PageHero>

        <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
          {/* ── What it replaces ── */}
          <section aria-labelledby="replaces-heading" className="mt-14 sm:mt-20">
            <h2 id="replaces-heading" className="max-w-2xl font-display text-[26px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[36px]">
              One app instead of the notebook, the receipt book and the spreadsheet
            </h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {REPLACES.map((r) => (
                <li key={r.title} className="rounded-[24px] p-5 ring-1 ring-bd-ink/[0.08] sm:p-6">
                  <r.icon className="h-6 w-6 text-bd-violet" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">{r.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-bd-slate">{r.body}</p>
                </li>
              ))}
            </ul>
          </section>

          {/* ── The real dashboard ── */}
          <figure className="mt-14 sm:mt-20">
            <div className="rounded-[28px] bg-bd-lilac p-1.5 ring-1 ring-bd-ink/[0.06] sm:p-2.5">
              <div className="aspect-[1920/1040] overflow-hidden rounded-[22px] bg-white">
                <Image src="/owner-dashboard-3.jpg" alt="The Beddilo owner dashboard: today's arrivals, occupancy and payments" width={1920} height={1040} className="h-full w-full object-cover" sizes="(min-width: 1152px) 1152px, 100vw" />
              </div>
            </div>
            <figcaption className="mt-3 text-[14px] text-bd-slate">The owner dashboard, shown with sample data.</figcaption>
          </figure>

          {/* ── Guests ── */}
          <section aria-labelledby="guests-heading" className="mt-14 grid gap-6 rounded-[28px] bg-bd-lilac p-6 sm:mt-20 sm:p-10 lg:grid-cols-[1.2fr_1fr] lg:items-center">
            <div>
              <h2 id="guests-heading" className="font-display text-[26px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[34px]">
                And your guests find you on Beddilo
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-bd-slate">
                Every property gets a free listing with its real rooms and prices. Students, travellers and families
                book straight with you and pay no booking fee. Your listing stays up even after the trial.
              </p>
            </div>
            <ul className="grid gap-3 text-[15px] text-bd-ink">
              <li className="flex items-start gap-3"><Search className="mt-0.5 h-5 w-5 shrink-0 text-bd-violet" aria-hidden="true" /> Listed in search for your town and region</li>
              <li className="flex items-start gap-3"><Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-bd-violet" aria-hidden="true" /> Your own booking link to share on WhatsApp and Instagram</li>
              <li className="flex items-start gap-3"><CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-bd-violet" aria-hidden="true" /> Guests pay you by MoMo or card when they book</li>
            </ul>
          </section>

          {/* ── How to start ── */}
          <section aria-labelledby="steps-heading" className="mt-14 sm:mt-20">
            <h2 id="steps-heading" className="font-display text-[26px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[36px]">
              Start in three steps
            </h2>
            <ol className="mt-8 grid gap-4 sm:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="rounded-[24px] p-5 ring-1 ring-bd-ink/[0.08] sm:p-6">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-bd-violet font-display text-[15px] font-bold text-white">{i + 1}</span>
                  <h3 className="mt-4 font-display text-[18px] font-bold text-bd-ink">{s.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-bd-slate">{s.body}</p>
                </li>
              ))}
            </ol>
            <p className="mt-5 text-[15px] text-bd-slate">
              Send your rooms to <a href={`mailto:${SALES_EMAIL}`} className="bd-focus rounded font-semibold text-bd-ink underline underline-offset-4">{SALES_EMAIL}</a>
              {SALES_WHATSAPP && <> or WhatsApp <a href={contactHref} target="_blank" rel="noopener noreferrer" className="bd-focus rounded font-semibold text-bd-ink underline underline-offset-4">{SALES_WHATSAPP_DISPLAY}</a></>}
              {' '}after you sign up. You can also reach our founder, Ebenezer Barning, on WhatsApp at{' '}
              <a href={`https://wa.me/${FOUNDER_WHATSAPP}`} target="_blank" rel="noopener noreferrer" className="bd-focus rounded font-semibold text-bd-ink underline underline-offset-4">{FOUNDER_WHATSAPP_DISPLAY}</a>.
            </p>
          </section>

          {/* ── Questions ── */}
          <section aria-labelledby="faq-heading" className="mt-14 sm:mt-20">
            <h2 id="faq-heading" className="font-display text-[26px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[36px]">Questions</h2>
            <div className="mt-6 max-w-3xl divide-y divide-bd-ink/10 border-y border-bd-ink/10">
              {FAQS.map((f) => (
                <details key={f.q} className="group py-1">
                  <summary className="bd-focus flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 rounded text-[16px] font-semibold text-bd-ink [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden="true" className="text-[22px] font-normal text-bd-violet transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="pb-4 pr-8 text-[15px] leading-relaxed text-bd-slate">{f.a}</p>
                </details>
              ))}
            </div>
            <p className="mt-5 text-[15px] text-bd-slate">
              Want the full feature list? See <Link href="/for-owners" className="bd-focus rounded font-semibold text-bd-violet-700 underline underline-offset-4">hostel</Link> or <Link href="/for-owners/hotels" className="bd-focus rounded font-semibold text-bd-violet-700 underline underline-offset-4">hotel and guest house</Link> management.
            </p>
          </section>

          {/* ── Closing ── */}
          <section aria-labelledby="cta-heading" className="mt-14 overflow-hidden rounded-[28px] bg-bd-violet p-7 text-white sm:mt-20 sm:p-12 lg:flex lg:items-center lg:justify-between lg:gap-12">
            <div className="max-w-xl">
              <h2 id="cta-heading" className="font-display text-[28px] font-bold leading-[1.05] tracking-[-0.035em] text-white sm:text-[40px]">
                {offer.founding ? `Claim one of ${offer.seatsLeft} founding places` : `Try Beddilo free for ${offer.trialDays} days`}
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-white/80">
                {offer.founding
                  ? `${FOUNDING_TRIAL_DAYS} days free, free setup and your price held for ${PRICE_LOCK_MONTHS} months.`
                  : 'Every Growth feature, no credit card needed.'}
              </p>
            </div>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row lg:mt-0 lg:shrink-0">
              <Link href={signupHref} className="bd-btn-peach bd-focus-on-dark">
                Start free <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a href={contactHref} className="bd-btn-on-dark bd-focus-on-dark" {...(SALES_WHATSAPP ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                {contactLabel}
              </a>
            </div>
          </section>
        </div>
      </main>

      <MarketplaceFooter />
    </div>
  )
}
