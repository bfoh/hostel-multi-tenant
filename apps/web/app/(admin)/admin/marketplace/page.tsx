import type { Metadata } from 'next'
import Link from 'next/link'

import { createAdminClient } from '@/lib/supabase/admin'
import { FUNNEL_PERIODS, funnelRows, parseFunnelPeriod } from '@/lib/analytics/funnel'

export const metadata: Metadata = { title: 'Marketplace funnel — Super Admin' }
export const dynamic = 'force-dynamic'

/**
 * The marketplace funnel baseline: anonymous screen counts from
 * marketplace_events plus bookings made through the public form
 * (migration 152). Access is enforced by the (admin) layout.
 */
export default async function MarketplaceFunnelPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>
}) {
  const days = parseFunnelPeriod((await searchParams).days)
  const to = new Date()
  const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000)

  const admin = createAdminClient()
  const { data, error } = await (admin as any).rpc('marketplace_funnel', {
    p_from: from.toISOString(),
    p_to: to.toISOString(),
  })
  const rows = funnelRows((data ?? []) as Array<{ step: string; total: number }>)
  const fmt = new Intl.NumberFormat('en-GH')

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

      <p className="text-xs leading-relaxed text-white/40">
        Visitors can start at any step (a search result can open a property page directly), so
        &ldquo;of previous step&rdquo; compares totals rather than following the same people.
        Bookings come from the bookings table (source: website), so they include bookings made on a
        property&rsquo;s own booking page as well as through the marketplace.
      </p>
    </div>
  )
}
