import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { resolveMobileContext } from '@/lib/auth/mobile-context'
import { Wallet, BarChart3, BookOpen, CreditCard, FileText } from 'lucide-react'
import { getDailyReport, getTenantToday, listDailyReports, rollupReports, deltaVs } from '@/lib/reports/daily'
import { Money, MoneyDelta, PercentDelta } from '@/components/ui/money'
import { Stat, StatStrip } from '@/components/ui/stat'
import { ListRow } from '@/components/ui/list-row'
import { formatDateRange } from '@/lib/format'
import { MobilePageTitle, MobileGroup } from '@/components/owner-mobile/mobile-shell'

export const metadata: Metadata = { title: 'Finance · Owner' }
export const dynamic = 'force-dynamic'

const LINKS = [
  { href: '/reports',          label: 'Reports',      sub: 'Occupancy, revenue and retention',  icon: BarChart3 },
  { href: '/accounting',       label: 'Accounting',   sub: 'Ledger, expenses, reconciliation',  icon: BookOpen },
  { href: '/invoices',         label: 'Invoices',     sub: 'Balances and receipts',             icon: FileText },
  { href: '/payments/drafts',  label: 'Bank drafts',  sub: 'Drafts waiting for review',         icon: CreditCard },
  { href: '/settings/billing', label: 'Subscription', sub: 'Plan, billing and payout account',  icon: Wallet },
]

function isoMinus(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}

export default async function OwnerMobileFinancePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const ctx = await resolveMobileContext(user.id)
  if (ctx.role !== 'owner' || !ctx.tenantId) redirect('/login')
  const tenantId: string = ctx.tenantId

  const today     = await getTenantToday(tenantId)
  const weekStart = isoMinus(today, 6)
  const prevStart = isoMinus(today, 13)
  const prevEnd   = isoMinus(today, 7)

  const [todayReport, thisWeekRows, lastWeekRows] = await Promise.all([
    getDailyReport(tenantId, today),
    listDailyReports(tenantId, weekStart, today),
    listDailyReports(tenantId, prevStart, prevEnd),
  ])

  const thisWeek = rollupReports(thisWeekRows)
  const lastWeek = rollupReports(lastWeekRows)
  const revenueDelta = deltaVs(thisWeek.revenue_total, lastWeek.revenue_total)
  const outstanding = todayReport?.outstanding_balance ?? 0

  const sources = [
    { label: 'Rooms',   value: thisWeek.revenue_rooms },
    { label: 'Food',    value: thisWeek.revenue_food },
    { label: 'Shop and bar', value: thisWeek.revenue_pos },
    { label: 'Walk-in', value: thisWeek.revenue_walkin },
  ]
  const sourceTotal = sources.reduce((s, x) => s + (x.value ?? 0), 0)
  // Whole-number shares that add up to exactly 100 (largest remainder).
  const shares = (() => {
    if (sourceTotal <= 0) return sources.map(() => 0)
    const raw = sources.map((x) => ((x.value ?? 0) / sourceTotal) * 100)
    const out = raw.map(Math.floor)
    let left = 100 - out.reduce((a, b) => a + b, 0)
    raw.map((r, i) => ({ i, rem: r - Math.floor(r) }))
      .sort((a, b) => b.rem - a.rem)
      .forEach(({ i }) => { if (left > 0) { out[i]++; left-- } })
    return out
  })()

  return (
    <div className="flex flex-col gap-6">
      <MobilePageTitle className="mb-0" title="Finance" description={`Last 7 days · ${formatDateRange(weekStart, today)}`} />

      <section aria-label="Earned this week" className="rounded-lg border border-border bg-surface px-4 py-4">
        <p className="text-[13px] font-medium text-text-secondary">Earned this week</p>
        <Money value={thisWeek.revenue_total} className="mt-1 block text-[32px] font-semibold leading-10 tracking-[-0.02em] text-text-primary" />
        {lastWeek.days > 0 ? (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[13px] text-text-tertiary">
            <MoneyDelta value={revenueDelta.delta} />
            {lastWeek.revenue_total > 0 && <PercentDelta value={revenueDelta.pct} />}
            <span>vs the previous 7 days</span>
          </p>
        ) : (
          <p className="mt-1 text-[13px] text-text-tertiary">No data for the previous 7 days yet</p>
        )}
      </section>

      <StatStrip columns={2}>
        <Stat
          label="Total owed"
          value={<Money value={outstanding} />}
          hint={outstanding > 0 ? 'Left to pay by guests, as of today' : 'Nothing owed'}
          href="/invoices"
        />
        <Stat
          label="Average occupancy"
          value={`${thisWeek.occupancy_pct_avg.toFixed(0)}%`}
          hint="Across the 7 days"
          href="/reports"
        />
      </StatStrip>

      <MobileGroup title="Where it came from">
        {sources.map((s, i) => {
          const share = shares[i]
          return (
            <li key={s.label} className="flex min-h-14 flex-col justify-center gap-1.5 px-4 py-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[15px] text-text-primary">{s.label}</span>
                <span className="flex items-baseline gap-3">
                  <Money value={s.value} className="text-right text-[15px] font-medium text-text-primary" />
                  <span className="num w-11 shrink-0 text-right text-[13px] text-text-tertiary">{share === 0 && (s.value ?? 0) > 0 ? '<1%' : `${share}%`}</span>
                </span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-surface-sunken" aria-hidden="true">
                <div className="h-full rounded-full bg-brand" style={{ width: share === 0 && (s.value ?? 0) > 0 ? '2px' : `${share}%` }} />
              </div>
            </li>
          )
        })}
      </MobileGroup>

      <MobileGroup title="Manage">
        {LINKS.map((l) => (
          <ListRow key={l.href} href={l.href} leading={<l.icon />} title={l.label} subtitle={l.sub} />
        ))}
      </MobileGroup>
    </div>
  )
}
