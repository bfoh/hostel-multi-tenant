import Link from 'next/link'
import { BedDouble, Building2, Hotel, LayoutGrid, Search } from 'lucide-react'
import type { MarketplaceVertical } from '@/lib/directory'

export type StayFilter = MarketplaceVertical | 'all'

/** The homepage's kind-of-stay tabs, in order. "All" leads: no kind of stay
 *  is the default (DESIGN.md, section 2). */
export const STAY_TABS: Array<{ key: StayFilter; label: string; icon: typeof Hotel }> = [
  { key: 'all', label: 'All', icon: LayoutGrid },
  { key: 'hostel', label: 'Hostels', icon: BedDouble },
  { key: 'hotel', label: 'Hotels', icon: Hotel },
  { key: 'apartment', label: 'Apartments', icon: Building2 },
]

/** Homepage URL for a tab; "All" is the plain homepage. */
export function stayTabHref(key: StayFilter): string {
  return key === 'all' ? '/' : `/?stay=${key}`
}

/**
 * One rounded search bar, "Where are you going?": a town or a property
 * name, searched within the selected kind of stay. A plain GET form to
 * /browse (?where= matches town or name), so it works before any script
 * loads. Towns that have listings are offered as suggestions.
 */
export function StaySearch({ stay, towns, defaultWhere }: {
  stay: StayFilter
  towns: string[]
  /** What the visitor searched for, kept in the box on /browse so they can
   *  see and change it. */
  defaultWhere?: string
}) {
  return (
    <form
      action="/browse"
      method="get"
      role="search"
      aria-label="Search places to stay"
      className="flex items-center gap-2 rounded-full border border-bd-ink/10 bg-white py-2 pl-6 pr-2 shadow-[0_2px_14px_rgba(34,20,48,0.12)] transition-shadow focus-within:shadow-[0_4px_22px_rgba(34,20,48,0.2)]"
    >
      <input type="hidden" name="type" value={stay} />
      <label className="flex min-w-0 flex-1 cursor-text flex-col">
        <span className="text-[13px] font-semibold leading-tight text-bd-ink">Where are you going?</span>
        <input
          name="where"
          defaultValue={defaultWhere}
          placeholder="Town or property name"
          autoComplete="off"
          enterKeyHint="search"
          list={towns.length > 0 ? 'stay-towns' : undefined}
          className="w-full bg-transparent text-[16px] leading-snug text-bd-ink outline-none placeholder:text-bd-slate"
        />
      </label>
      {towns.length > 0 && (
        <datalist id="stay-towns">
          {towns.map((t) => <option key={t} value={t} />)}
        </datalist>
      )}
      <button
        type="submit"
        aria-label="Search"
        className="bd-focus flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-bd-violet text-white transition-colors hover:bg-bd-violet-900"
      >
        <Search className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" />
      </button>
    </form>
  )
}

/** Kind-of-stay tabs: links, so each choice is a real page the server
 *  renders (and the back button undoes). On the homepage they filter the
 *  homepage; /browse passes hrefFor to keep the visitor on its results. */
export function StayTabs({ stay, hrefFor = stayTabHref }: { stay: StayFilter; hrefFor?: (key: StayFilter) => string }) {
  return (
    <nav aria-label="Kind of stay" className="border-b border-bd-ink/10">
      <ul className="mx-auto flex max-w-6xl justify-between gap-2 px-5 sm:justify-center sm:gap-12 sm:px-6">
        {STAY_TABS.map(({ key, label, icon: Icon }) => {
          const current = key === stay
          return (
            <li key={key}>
              <Link
                href={hrefFor(key)}
                scroll={false}
                aria-current={current ? 'page' : undefined}
                className={`bd-focus -mb-px flex min-h-[64px] flex-col items-center justify-center gap-1.5 border-b-2 px-2 pb-2 pt-1 text-[13px] font-semibold transition-colors ${
                  current
                    ? 'border-bd-ink text-bd-ink'
                    : 'border-transparent text-bd-slate hover:border-bd-ink/20 hover:text-bd-ink'
                }`}
              >
                <Icon className="h-6 w-6" strokeWidth={current ? 2 : 1.6} aria-hidden="true" />
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
