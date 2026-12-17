import type { Metadata } from 'next'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'

import { createAdminClient } from '@/lib/supabase/admin'
import { FUNNEL_PERIODS, funnelRows, parseFunnelPeriod, planTargets, SEARCH_RATE_TARGET } from '@/lib/analytics/funnel'
import { WEB_VITAL_METRICS } from '@/lib/analytics/marketplace-events'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { LinkSegmentedControl } from '@/components/ui/segmented-control'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Alert } from '@/components/ui/alert'
import { TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { formatVital, GOOD, MIN_SAMPLES, PLAN_LCP_TARGET_MS, vitalsTable, type VitalsRow } from '@/lib/analytics/web-vitals'

export const metadata: Metadata = { title: 'Marketplace funnel — Platform admin' }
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
  const lcpHome = vitalsTable(vitals, 'mobile')[0].cells.LCP

  const vitalsCellTone = (passes: boolean | null) =>
    passes === null ? 'text-text-secondary' : passes ? 'text-success' : 'text-warning'

  return (
    <div className="mx-auto max-w-[60rem]">
      <PageHeader
        title="Marketplace funnel"
        description="Anonymous counts: no cookies and no personal data. Crawlers are not counted."
        actions={
          <LinkSegmentedControl
            aria-label="Period"
            items={FUNNEL_PERIODS.map((d) => ({ href: `/admin/marketplace?days=${d}`, label: `${d} days`, active: d === days }))}
          />
        }
      />

      {!error && (
        <section aria-labelledby="targets-heading" className="mb-8">
          <SectionHeader title={<span id="targets-heading">Redesign targets</span>} />
          <StatStrip columns={3}>
            <Stat
              label="Searches per 100 homepage visits"
              value={targets.searchRate ?? '—'}
              hint={`Target ${SEARCH_RATE_TARGET} · ${fmt.format(targets.searches)} searches, ${fmt.format(targets.homeVisits)} visits`}
            />
            <Stat
              label="Booking forms opened"
              value={fmt.format(targets.bookingStarts.current)}
              hint={
                targets.bookingStarts.changePct === null
                  ? `None in the ${days} days before`
                  : `${targets.bookingStarts.changePct > 0 ? '+' : targets.bookingStarts.changePct < 0 ? '\u2212' : ''}${Math.abs(targets.bookingStarts.changePct)}% on the ${days} days before (${fmt.format(targets.bookingStarts.previous)})`
              }
            />
            <Stat
              label="Homepage main content on phones (p75)"
              value={lcpHome.samples > 0 ? formatVital('LCP', lcpHome.p75) : '—'}
              hint={`Target under ${PLAN_LCP_TARGET_MS / 1000} s · ${fmt.format(lcpHome.samples)} page loads${lcpHome.samples > 0 && !lcpHome.enough ? ', too few to judge' : ''}`}
            />
          </StatStrip>
        </section>
      )}

      <section aria-labelledby="funnel-heading" className="mb-8">
        <SectionHeader title={<span id="funnel-heading">Funnel</span>} />
        {error ? (
          <Alert tone="danger" title="Couldn’t load the funnel">
            {error.message}. Has migration 152 been applied?
          </Alert>
        ) : (
          <TableCard>
            <Table caption="Marketplace funnel steps">
              <THead>
                <TR>
                  <TH>Step</TH>
                  <TH align="right">Total</TH>
                  <TH align="right">Of previous step</TH>
                </TR>
              </THead>
              <TBody>
                {rows.map((r) => (
                  <TR key={r.step}>
                    <TD className="font-medium">{r.label}</TD>
                    <TD align="right">{fmt.format(r.total)}</TD>
                    <TD align="right" muted>{r.ofPrevious === null ? '—' : `${r.ofPrevious}%`}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableCard>
        )}
      </section>

      <section aria-labelledby="speed-heading" className="mb-6">
        <SectionHeader
          title={<span id="speed-heading">Page speed for real visitors</span>}
          description="75th percentile. Green meets the target, amber doesn’t."
        />
        {vitalsError ? (
          <Alert tone="danger" title="Couldn’t load page speed">
            {vitalsError.message}. Has migration 153 been applied?
          </Alert>
        ) : (
          <div className="flex flex-col gap-4">
            {(['mobile', 'desktop'] as const).map((device) => (
              <TableCard key={device}>
                <div className="border-b border-border-muted px-4 py-2.5 text-[13px] font-semibold text-text-primary">
                  {device === 'mobile' ? 'Phones' : 'Computers'}
                </div>
                <Table caption={`${device === 'mobile' ? 'Phones' : 'Computers'}, 75th percentile`}>
                  <THead>
                    <TR>
                      <TH>Page</TH>
                      {WEB_VITAL_METRICS.map((m) => (
                        <TH key={m} align="right">
                          {m} <span className="font-normal text-text-tertiary">≤ {formatVital(m, GOOD[m])}</span>
                        </TH>
                      ))}
                    </TR>
                  </THead>
                  <TBody>
                    {vitalsTable(vitals, device).map(({ route, cells }) => (
                      <TR key={route}>
                        <TD className="whitespace-nowrap font-medium">{PAGE_NAMES[route]}</TD>
                        {WEB_VITAL_METRICS.map((m) => {
                          const c = cells[m]
                          return (
                            <TD key={m} align="right" className="py-2.5">
                              <span className={`inline-flex items-center gap-1 font-medium ${vitalsCellTone(c.passes)}`}>
                                {c.passes === true && <CheckCircle2 className="size-3.5" aria-label="meets target" />}
                                {c.passes === false && <AlertTriangle className="size-3.5" aria-label="misses target" />}
                                {c.samples > 0 ? formatVital(m, c.p75) : '—'}
                              </span>
                              <span className="block text-xs font-normal text-text-tertiary">
                                {c.samples === 0 ? 'no loads' : `${fmt.format(c.samples)} loads${c.enough ? ` · ${c.goodPct}% good` : ''}`}
                              </span>
                            </TD>
                          )
                        })}
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </TableCard>
            ))}
          </div>
        )}
        <p className="mt-3 text-[13px] leading-relaxed text-text-tertiary">
          Measured in visitors&rsquo; own browsers on each page they land on (LCP: main content shown;
          INP: response to taps; CLS: layout jumps). Green and amber appear from {MIN_SAMPLES} loads; below
          that a 75th percentile says little. Safari and Firefox don&rsquo;t report every metric.
        </p>
      </section>

      <p className="text-[13px] leading-relaxed text-text-tertiary">
        Visitors can start at any step (a search result can open a property page directly), so
        &ldquo;of previous step&rdquo; compares totals rather than following the same people.
        Bookings come from the bookings table (source: website), so they include bookings made on a
        property&rsquo;s own booking page as well as through the marketplace.
      </p>
    </div>
  )
}
