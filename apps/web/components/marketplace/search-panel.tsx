import Link from 'next/link'
import { MapPin, Search } from 'lucide-react'
import { STAY_TABS, stayTabHref, type StayFilter } from '@/components/marketplace/stay-search'
import { townSearchHref } from '@/lib/marketplace-search'

/**
 * The white search panel from the homepage, shared with /browse: one
 * "Where are you going?" field (a plain GET form to /browse, ?where=
 * matches town or name, so it works before any script loads), the
 * kind-of-stay switch as icon tabs, and, when there are several, the towns
 * with listings as one-tap pills with their counts.
 */
export function SearchPanel({
  stay,
  towns,
  defaultWhere,
  hrefFor = stayTabHref,
  showTowns = true,
  className = '',
}: {
  stay: StayFilter
  towns: Array<{ town: string; count: number }>
  defaultWhere?: string
  /** Where each kind-of-stay tab goes: the homepage filters itself;
   *  /browse keeps the visitor on its results. */
  hrefFor?: (key: StayFilter) => string
  showTowns?: boolean
  className?: string
}) {
  const noun = (n: number) => (n === 1 ? 'place to stay' : 'places to stay')
  return (
    <div className={`bd-float rounded-[24px] bg-white p-2 ring-1 ring-bd-ink/[0.06] sm:p-2.5 ${className}`}>
      <div className="sm:flex sm:items-center sm:gap-2">
        <form
          action="/browse"
          method="get"
          role="search"
          aria-label="Search places to stay"
          className="flex flex-1 items-center gap-2 rounded-2xl bg-bd-lilac pl-4 pr-1.5 ring-bd-violet transition-shadow focus-within:ring-2 sm:bg-transparent"
        >
          <input type="hidden" name="type" value={stay} />
          <Search className="h-5 w-5 shrink-0 text-bd-violet" aria-hidden="true" />
          <input
            name="where"
            defaultValue={defaultWhere}
            aria-label="Where are you going? Town or property name"
            placeholder="Town or property"
            autoComplete="off"
            enterKeyHint="search"
            list={towns.length > 0 ? 'stay-towns' : undefined}
            className="min-w-0 flex-1 bg-transparent py-3.5 text-[16px] text-bd-ink outline-none placeholder:text-bd-slate"
          />
          {towns.length > 0 && (
            <datalist id="stay-towns">
              {towns.map((t) => <option key={t.town} value={t.town} />)}
            </datalist>
          )}
          <button type="submit" className="bd-focus h-11 shrink-0 rounded-full bg-bd-violet px-5 text-[15px] font-semibold text-white transition-colors hover:bg-bd-violet-700 sm:h-12 sm:px-7">
            Search
          </button>
        </form>

        <nav aria-label="Kind of stay" className="mt-2 sm:mt-0 sm:border-l sm:border-bd-ink/10 sm:pl-2">
          <ul className="grid grid-cols-4 gap-1">
            {STAY_TABS.map(({ key, label, icon: Icon }) => {
              const current = key === stay
              return (
                <li key={key}>
                  <Link
                    href={hrefFor(key)}
                    scroll={false}
                    aria-current={current ? 'page' : undefined}
                    className={`bd-focus flex h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-[12px] font-semibold transition-colors sm:px-3 ${
                      current ? 'bg-bd-violet-50 text-bd-violet' : 'text-bd-slate hover:bg-bd-lilac hover:text-bd-ink'
                    }`}
                  >
                    <Icon className="h-5 w-5" strokeWidth={current ? 2.2 : 1.7} aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>

      {showTowns && towns.length > 1 && (
        <ul aria-label="Towns" className="-mx-2 mt-1 flex gap-2 overflow-x-auto px-2 pb-0.5 pt-1 [mask-image:linear-gradient(to_right,#000_85%,transparent)] [scrollbar-width:none] sm:mx-0 sm:[mask-image:none] sm:mt-2 sm:flex-wrap sm:border-t sm:border-bd-ink/[0.07] sm:px-2 sm:pt-2.5">
          {towns.map((t) => (
            <li key={t.town} className="shrink-0">
              <Link
                href={townSearchHref(t.town, stay)}
                className="bd-focus inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full bg-bd-lilac pl-3.5 pr-2 text-[14px] font-semibold text-bd-ink transition-colors hover:bg-bd-violet-100"
              >
                <MapPin className="h-3.5 w-3.5 text-bd-violet" aria-hidden="true" />
                {t.town}
                <span className="grid h-7 min-w-[1.75rem] place-items-center rounded-full bg-white px-1.5 text-[12px] tabular-nums text-bd-violet">
                  <span className="sr-only">, </span>{t.count}<span className="sr-only"> {noun(t.count)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
