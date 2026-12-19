import Link from 'next/link'
import { BeddiloPronunciation, BeddiloWordmark } from '@/components/brand/beddilo-logo'
import { CONTACT_EMAIL, salesWhatsAppUrl } from '@/lib/brand'

const COLUMNS: Array<{ heading: string; links: Array<{ label: string; href: string }> }> = [
  {
    heading: 'Find a stay',
    links: [
      { label: 'Hostels', href: '/hostels' },
      { label: 'Hotels', href: '/hotels' },
      { label: 'Apartments', href: '/apartments' },
      // Region landing pages (lib/browse-paths.ts), so each label names the
      // region it covers.
      { label: 'Hostels in Greater Accra', href: '/hostels/greater-accra-region' },
      { label: 'Hostels in Ashanti', href: '/hostels/ashanti-region' },
      { label: 'Hostels in Central Region', href: '/hostels/central-region' },
      { label: 'Student hostel prices', href: '/guides' },
    ],
  },
  {
    heading: 'For property owners',
    links: [
      { label: 'List your property', href: '/list-your-property' },
      { label: 'Founding owner offer', href: '/launch' },
      { label: 'Hostel management system', href: '/for-owners' },
      { label: 'Hotel and guest house system', href: '/for-owners/hotels' },
      { label: 'Pricing', href: '/for-owners#pricing' },
      { label: 'FAQ', href: '/for-owners#faq' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'Contact', href: `mailto:${CONTACT_EMAIL.hello}` },
      { label: 'WhatsApp', href: salesWhatsAppUrl() },
      { label: 'Support', href: `mailto:${CONTACT_EMAIL.support}` },
      { label: 'Log in', href: '/login' },
    ],
  },
]

/**
 * Shared footer for all four marketplace surfaces (homepage, /browse,
 * /listing/[slug], /for-owners) — previously duplicated between the
 * homepage and /for-owners, and absent entirely from the other two.
 */
export function MarketplaceFooter() {
  return (
    <footer className="border-t border-bd-ink/10 bg-bd-mist text-bd-ink">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6 sm:py-14">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" aria-label="Beddilo home" className="bd-focus -mx-1 inline-flex min-h-[44px] items-center rounded-md px-1 text-bd-plum">
              <BeddiloWordmark className="h-7 w-auto" title="" />
            </Link>
            <BeddiloPronunciation className="mt-1" />
            <p className="mt-3 max-w-xs text-[14px] leading-relaxed text-bd-slate">
              Hostels, hotels and apartments across Ghana, booked directly with the property.
            </p>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.heading}>
              <h2 className="text-[14px] font-semibold text-bd-ink">{col.heading}</h2>
              <ul className="mt-1 text-[14px] sm:mt-3 sm:space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label} className={l.href.endsWith('#pricing') ? 'hide-in-app' : undefined}>
                    {l.href.startsWith('mailto:') ? (
                      <a href={l.href} className="bd-focus block rounded-sm py-3 sm:inline sm:py-0 text-bd-slate transition-colors hover:text-bd-ink hover:underline">
                        {l.label}
                      </a>
                    ) : (
                      <Link href={l.href} className="bd-focus block rounded-sm py-3 sm:inline sm:py-0 text-bd-slate transition-colors hover:text-bd-ink hover:underline">
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-bd-ink/10 pt-6 text-[13px] text-bd-slate sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Beddilo</p>
          <div className="flex gap-6 max-sm:-my-3">
            <Link href="/privacy" className="bd-focus inline-block rounded-sm py-3 sm:py-0 hover:text-bd-ink hover:underline">Privacy</Link>
            <Link href="/terms" className="bd-focus inline-block rounded-sm py-3 sm:py-0 hover:text-bd-ink hover:underline">Terms</Link>
            <a href={`mailto:${CONTACT_EMAIL.support}`} className="bd-focus inline-block rounded-sm py-3 sm:py-0 hover:text-bd-ink hover:underline">Support</a>
          </div>
        </div>
      </div>
    </footer>
  )
}
