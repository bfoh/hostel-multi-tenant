import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { CalendarDays } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { resolveMobileContext } from '@/lib/auth/mobile-context'
import { listDailyReports, getTenantToday } from '@/lib/reports/daily'
import { HistoryRow } from '../_components/history-row'
import { PageHeader } from '@/components/ui/page-header'
import { ListGroup } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/empty-state'

export const metadata: Metadata = { title: 'Digest history' }
export const dynamic = 'force-dynamic'

const HISTORY_DAYS = 90

export default async function OwnerDigestHistoryPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const ctx = await resolveMobileContext(user.id)
  if (ctx.role !== 'owner' || !ctx.tenantId) redirect('/login')
  const tenantId: string = ctx.tenantId

  const today    = await getTenantToday(tenantId)
  const startIso = isoMinus(today, HISTORY_DAYS)
  const rows     = await listDailyReports(tenantId, startIso, today)

  // Newest first for the list view.
  const sorted = [...rows].sort((a, b) => (a.report_date < b.report_date ? 1 : -1))

  // Group by month: "December 2026", newest first.
  const months: { key: string; label: string; rows: typeof sorted }[] = []
  for (const r of sorted) {
    const key = r.report_date.slice(0, 7)
    let m = months.find((x) => x.key === key)
    if (!m) {
      m = { key, label: formatLongMonth(r.report_date), rows: [] }
      months.push(m)
    }
    m.rows.push(r)
  }

  return (
    <div className="mx-auto w-full max-w-reading">
      <PageHeader
        breadcrumbs={[{ label: 'Today', href: '/owner-digest' }, { label: 'History' }]}
        title="Digest history"
        description={`Daily summaries from the last ${HISTORY_DAYS} days`}
      />

      {sorted.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState icon={<CalendarDays />} title="No past digests yet" description="A summary is saved at the end of each day. They’ll appear here." />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {months.map((m) => (
            <ListGroup key={m.key} title={m.label}>
              {m.rows.map((r) => (
                <HistoryRow key={r.report_date} report={r} />
              ))}
            </ListGroup>
          ))}
        </div>
      )}
    </div>
  )
}

function formatLongMonth(iso: string): string {
  const [y, mo] = iso.split('-').map(Number)
  const name = new Date(Date.UTC(y, mo - 1, 15)).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' })
  return `${name} ${y}`
}

function isoMinus(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}
