import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { Repeat2 } from 'lucide-react'
import { formatDate } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/feedback'
import { Avatar } from '@/components/ui/avatar'
import { Legend, REPORTS_CRUMB, ReportCard } from '@/components/reports/report-ui'
import { calculateInvoiceFinancials } from '@/lib/data/booking-finance'

export const metadata: Metadata = { title: 'Retention' }

/** "about 4 months", "2 weeks", "5 nights": stay length in words people use. */
function stayLength(days: number) {
  const d = Math.round(days)
  if (d < 14) return `${d} night${d === 1 ? '' : 's'}`
  if (d < 60) return `about ${Math.round(d / 7)} weeks`
  const m = Math.round(d / 30.4)
  return `about ${m} month${m === 1 ? '' : 's'}`
}

const todayIso = () => new Date().toISOString().slice(0, 10)

async function getRetentionData(tenantId: string) {
  const supabase = createAdminClient()

  // Fetch all bookings with occupant info (non-cancelled/no_show)
  const { data: bookings } = await supabase
    .from('bookings')
    .select(`
      id, occupant_id, final_amount, paid_amount,
      booking_charges(amount, paid),
      check_in_date, check_out_date, status, created_at,
      occupants(id, first_name, last_name, phone, email, type, institution)
    `)
    .eq('tenant_id', tenantId)
    .not('status', 'in', '("cancelled","no_show")')
    .order('check_in_date', { ascending: false })

  if (!bookings || bookings.length === 0) return { repeatGuests: [], summary: null }

  // Group by occupant_id
  const byOccupant = new Map<string, typeof bookings>()
  for (const b of bookings) {
    const oid = b.occupant_id
    if (!oid) continue
    if (!byOccupant.has(oid)) byOccupant.set(oid, [])
    byOccupant.get(oid)!.push(b)
  }

  // Build per-occupant stats
  const guestStats = Array.from(byOccupant.entries()).map(([, bks]) => {
    const occ = Array.isArray(bks[0].occupants) ? bks[0].occupants[0] : bks[0].occupants
    const totalSpent = bks.reduce(
      (sum, booking) => sum + calculateInvoiceFinancials(booking).invoiceReceived,
      0,
    )
    const avgStayDays = bks.reduce((s, b) => {
      const cin  = new Date(b.check_in_date).getTime()
      const cout = new Date(b.check_out_date).getTime()
      return s + Math.max(1, Math.ceil((cout - cin) / 86_400_000))
    }, 0) / bks.length
    const lastStay = bks[0].check_in_date
    const firstStay = bks[bks.length - 1].check_in_date
    return { occ, stayCount: bks.length, totalSpent, avgStayDays, lastStay, firstStay }
  })

  // Sort by total spent descending
  guestStats.sort((a, b) => b.totalSpent - a.totalSpent)

  const repeatGuests   = guestStats.filter((g) => g.stayCount > 1)
  const oneTimeGuests  = guestStats.filter((g) => g.stayCount === 1)

  const totalUniqueOccupants  = guestStats.length
  const totalRepeat            = repeatGuests.length
  const retentionRate          = totalUniqueOccupants > 0
    ? Math.round((totalRepeat / totalUniqueOccupants) * 100)
    : 0

  const avgStaysPerRepeat = repeatGuests.length > 0
    ? (repeatGuests.reduce((s, g) => s + g.stayCount, 0) / repeatGuests.length).toFixed(1)
    : '0'

  const topSpenders = guestStats.slice(0, 10)

  const summary = {
    totalUniqueOccupants,
    totalRepeat,
    oneTime: oneTimeGuests.length,
    retentionRate,
    avgStaysPerRepeat,
    topSpenders,
    repeatGuests: repeatGuests.slice(0, 20),
  }

  return { summary }
}

export default async function RetentionPage() {
  const headersList = await headers()
  const tenantId    = headersList.get('x-tenant-id') ?? ''

  const { summary } = await getRetentionData(tenantId)

  const header = (
    <PageHeader
      className="mb-0"
      breadcrumbs={[REPORTS_CRUMB, { label: 'Retention' }]}
      title="Retention"
      description="Repeat guests, loyalty and your top spenders."
    />
  )

  if (!summary) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Card>
          <EmptyState icon={<Repeat2 />} title="No bookings yet" description="Retention insights appear once bookings are recorded." />
        </Card>
      </div>
    )
  }

  const name = (g: (typeof summary.topSpenders)[number]) => `${g.occ?.first_name ?? ''} ${g.occ?.last_name ?? ''}`.trim() || 'Guest'

  return (
    <div className="flex flex-col gap-6">
      {header}

      <StatStrip columns={4}>
        <Stat label="Guests" info="Everyone who has booked at least once (cancelled and no-show bookings aren’t counted)." value={summary.totalUniqueOccupants} hint="Ever booked" />
        <Stat label="Returning guests" value={summary.totalRepeat} hint="2 or more stays" />
        <Stat label="Come back" info="Returning guests ÷ all guests." value={`${summary.retentionRate}%`} hint="Of guests book again" />
        <Stat label="Stays per returning guest" value={`${summary.avgStaysPerRepeat}`} hint="On average" />
      </StatStrip>

      <ReportCard title="New and returning guests">
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-sunken" aria-hidden="true">
          <div className="h-full bg-chart-1" style={{ width: `${summary.retentionRate}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <Legend items={[{ label: `Returning (${summary.totalRepeat})`, tone: 1 }, { label: `New (${summary.oneTime})`, tone: 'neutral' }]} />
          <p className="text-[13px] text-text-tertiary">
            {summary.totalRepeat} of {summary.totalUniqueOccupants} guests have stayed more than once.
          </p>
        </div>
      </ReportCard>

      {/* The two lists stack full width: their rows differ in height, so side by side they never end together. */}
      <div className="flex flex-col gap-6">
        <ReportCard title="Top spenders" description="By total paid, all stays" flush>
          {summary.topSpenders.length === 0 ? (
            <EmptyState size="sm" title="No payments yet" />
          ) : (
            <ol className="divide-y divide-border-muted">
              {summary.topSpenders.map((g, i) => (
                <li key={i} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                  <span className="num w-5 shrink-0 text-right text-[13px] font-medium text-text-tertiary">{i + 1}</span>
                  <Avatar name={name(g)} size="md" />
                  <div className="min-w-0 flex-1">
                    {/* Names wrap rather than cut off. Details take two lines on phones and one from 640 px. */}
                    <p className="text-sm font-medium text-text-primary">{name(g)}</p>
                    <p className="text-xs text-text-tertiary">
                      <span className="max-sm:block">
                        {g.stayCount} stay{g.stayCount !== 1 ? 's' : ''} · {g.stayCount > 1 ? 'usually ' : ''}{stayLength(g.avgStayDays)}
                      </span>
                      <span className="max-sm:hidden" aria-hidden="true"> · </span>
                      <span className="max-sm:block">
                      {/* lastStay is the latest check-in date, so it is when that stay starts. */}
                      {g.lastStay === todayIso() ? (
                        'Latest stay starts today'
                      ) : (
                        <>
                          {g.lastStay > todayIso() ? 'Next stay starts ' : 'Latest stay started '}
                          <span className="whitespace-nowrap">{formatDate(g.lastStay)}</span>
                        </>
                      )}
                      </span>
                    </p>
                  </div>
                  <Money value={g.totalSpent} className="shrink-0 self-start text-right text-sm font-semibold text-text-primary" />
                </li>
              ))}
            </ol>
          )}
        </ReportCard>

        <ReportCard title="Returning guests" description="Guests with 2 or more stays (top 20)" flush>
          {summary.repeatGuests.length === 0 ? (
            <EmptyState size="sm" title="No repeat guests yet" description="Guests who book a second stay show up here." />
          ) : (
            <ul className="divide-y divide-border-muted">
              {summary.repeatGuests.map((g, i) => (
                <li key={i} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                  <Avatar name={name(g)} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-text-primary">{name(g)}</p>
                    <p className="text-xs text-text-tertiary">
                      {[g.occ?.institution ?? g.occ?.type, g.occ?.phone].filter(Boolean).join(' · ') || '—'}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1 self-start">
                    <Money value={g.totalSpent} className="text-sm font-semibold text-text-primary" />
                    <Badge tone="neutral">{g.stayCount} stays</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </ReportCard>
      </div>
    </div>
  )
}
