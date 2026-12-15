import type { Metadata } from 'next'
import Link from 'next/link'

import { createAdminClient } from '@/lib/supabase/admin'
import { FUNNEL_PERIODS, funnelRows, parseFunnelPeriod, planTargets, SEARCH_RATE_TARGET } from '@/lib/analytics/funnel'
import { WEB_VITAL_METRICS } from '@/lib/analytics/marketplace-events'
import { formatVital, GOOD, MIN_SAMPLES, PLAN_LCP_TARGET_MS, vitalsTable, type VitalsRow } from '@/lib/analytics/web-vitals'

export const metadata: Metadata = { title: 'Marketplace funnel — Super Admin' }
export const dynamic = 'force-dynamic'

/**
 * The marketplace funnel baseline: anonymous screen counts from
 * marketplace_events plus bookings made through the public form
 * (migration 152), the redesign's targets and real-user page speed
 * (migration 153; docs/marketplace/measurement.md). Access is enforced by
 * the (admin) layout.
 */

const PAGE_NAMES = { home: 'Homepage', browse: 'Search results', listing: 'Property page', book: 'Booking page' } as const
export default async function MarketplaceFunnelPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>
}) {
  const days = parseFunnelPeriod((await searchParams).days)
  const to = new Date()
  const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000)

  const before = new Date(from.getTime() - days * 24 * 60 * 60 * 1000)

  const admin = createAdminClient() as any
  const period = (a: Date, b: Date) => ({ p_from: a.toISOString(), p_to: b.toISOString() })
  const [{ data, error }, { data: previousData }, { data: vitalsData, error: vitalsError }] = await Promise.all([
    admin.rpc('marketplace_funnel', period(from, to)),
    admin.rpc('marketplace_funnel', period(before, from)),
    admin.rpc('marketplace_web_vitals', period(from, to)),
  ])
  const totals = (data ?? []) as Array<{ step: string; total: number }>
  const rows = funnelRows(totals)
  const targets = planTargets(totals, (previousData ?? []) as Array<{ step: string; total: number }>)
  const vitals = (vitalsData ?? []) as VitalsRow[]
  const fmt = new Intl.NumberFormat('en-GH')
  const tile = 'rounded-xl border border-white/10 bg-white/[0.03] p-4'
  const lcpHome = vitalsTable(vitals, 'mobile')[0].cells.LCP

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Marketplace funnel</h1>
          <p className="mt-1 text-sm text-white/50">
            Anonymous counts: no cookies and no personal data. Crawlers are not counted.
          </p>
        </div>
        <nav aria-label="Period" className="flex gap-1 rounded-lg bg-white/5 p-1">
          {FUNNEL_PERIODS.map((d) => (
            <Link
              key={d}
              href={`/admin/marketplace?days=${d}`}
              aria-current={d === days ? 'page' : undefined}
              className={[
                'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                d === days ? 'bg-white text-black' : 'text-white/60 hover:text-white',
              ].join(' ')}
            >
              {d} days
            </Link>
          ))}
        </nav>
      </div>

      {!error && (
        <section aria-labelledby="targets-heading" className="space-y-3">
          <h2 id="targets-heading" className="text-sm font-semibold text-white/80">Redesign targets</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className={tile}>
              <p className="text-xs text-white/50">Searches per 100 homepage visits</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{targets.searchRate ?? '—'}</p>
              <p className="mt-1 text-xs text-white/50">
                Target {SEARCH_RATE_TARGET} · {fmt.format(targets.searches)} searches, {fmt.format(targets.homeVisits)} visits
              </p>
            </div>
            <div className={tile}>
              <p className="text-xs text-white/50">Booking forms opened</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{fmt.format(targets.bookingStarts.current)}</p>
              <p className="mt-1 text-xs text-white/50">
                {targets.bookingStarts.changePct === null
                  ? `None in the ${days} days before`
                  : `${targets.bookingStarts.changePct > 0 ? '+' : ''}${targets.bookingStarts.changePct}% on the ${days} days before (${fmt.format(targets.bookingStarts.previous)})`}
              </p>
            </div>
            <div className={tile}>
              <p className="text-xs text-white/50">Homepage main content on phones (p75)</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{lcpHome.samples > 0 ? formatVital('LCP', lcpHome.p75) : '—'}</p>
              <p className="mt-1 text-xs text-white/50">
                Target under {PLAN_LCP_TARGET_MS / 1000} s · {fmt.format(lcpHome.samples)} page loads{lcpHome.samples > 0 && !lcpHome.enough ? ', too few to judge' : ''}
              </p>
            </div>
          </div>
        </section>
      )}

      {error ? (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-950/40 p-4 text-sm text-red-200">
          Could not load the funnel: {error.message}. Has migration 152 been applied?
        </p>
      ) : (
        <table className="w-full overflow-hidden rounded-xl border border-white/10 text-sm">
          <thead className="bg-white/5 text-left text-white/50">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Step</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Total</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Of previous step</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {rows.map((r) => (
              <tr key={r.step}>
                <th scope="row" className="px-4 py-3 text-left font-normal text-white/85">{r.label}</th>
                <td className="px-4 py-3 text-right tabular-nums">{fmt.format(r.total)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-white/60">
                  {r.ofPrevious === null ? '—' : `${r.ofPrevious}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <section aria-labelledby="speed-heading" className="space-y-3">
        <h2 id="speed-heading" className="text-sm font-semibold text-white/80">Page speed for real visitors</h2>
        {vitalsError ? (
          <p role="alert" className="rounded-lg border border-red-500/40 bg-red-950/40 p-4 text-sm text-red-200">
            Could not load page speed: {vitalsError.message}. Has migration 153 been applied?
          </p>
        ) : (
          (['mobile', 'desktop'] as const).map((device) => (
            <table key={device} className="w-full overflow-hidden rounded-xl border border-white/10 text-sm">
              <caption className="pb-2 text-left text-xs text-white/50">{device === 'mobile' ? 'Phones' : 'Computers'}, 75th percentile</caption>
              <thead className="bg-white/5 text-left text-white/50">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Page</th>
                  {WEB_VITAL_METRICS.map((m) => (
                    <th key={m} scope="col" className="px-4 py-3 text-right font-medium">
                      {m} <span className="font-normal text-white/35">≤ {formatVital(m, GOOD[m])}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {vitalsTable(vitals, device).map(({ route, cells }) => (
                  <tr key={route}>
                    <th scope="row" className="px-4 py-3 text-left font-normal text-white/85">{PAGE_NAMES[route]}</th>
                    {WEB_VITAL_METRICS.map((m) => {
                      const c = cells[m]
                      return (
                        <td key={m} className="px-4 py-3 text-right tabular-nums">
                          <span className={c.passes === null ? 'text-white/60' : c.passes ? 'text-emerald-300' : 'text-amber-300'}>
                            {c.samples > 0 ? formatVital(m, c.p75) : '—'}
                          </span>
                          <span className="block text-xs text-white/40">
                            {c.samples === 0 ? 'no loads' : `${fmt.format(c.samples)} loads${c.enough ? ` · ${c.goodPct}% good` : ''}`}
                          </span>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          ))
        )}
        <p className="text-xs leading-relaxed text-white/40">
          Measured in visitors&rsquo; own browsers on each page they land on (LCP: main content shown;
          INP: response to taps; CLS: layout jumps). Green and amber appear from {MIN_SAMPLES} loads; below
          that a 75th percentile says little. Safari and Firefox don&rsquo;t report every metric.
        </p>
      </section>

      <p className="text-xs leading-relaxed text-white/40">
        Visitors can start at any step (a search result can open a property page directly), so
        &ldquo;of previous step&rdquo; compares totals rather than following the same people.
        Bookings come from the bookings table (source: website), so they include bookings made on a
        property&rsquo;s own booking page as well as through the marketplace.
      </p>
    </div>
  )
}
