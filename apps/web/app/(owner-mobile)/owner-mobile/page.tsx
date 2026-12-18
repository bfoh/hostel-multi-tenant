import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { History, Moon } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { resolveMobileContext } from '@/lib/auth/mobile-context'
import { getDailyReport, getTenantToday } from '@/lib/reports/daily'
import { DigestCard } from '@/app/(tenant)/owner-digest/_components/digest-card'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { formatDate, formatTime } from '@/lib/format'
import { MobilePageTitle } from '@/components/owner-mobile/mobile-shell'

export const metadata: Metadata = { title: 'Today · Owner' }
export const dynamic = 'force-dynamic'

export default async function OwnerMobileTodayPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const ctx = await resolveMobileContext(user.id)
  if (ctx.role !== 'owner' || !ctx.tenantId) redirect('/login')
  const tenantId: string = ctx.tenantId

  const today        = await getTenantToday(tenantId)
  const yesterdayIso = isoMinus(today, 1)
  const [todayReport, yesterdayReport] = await Promise.all([
    getDailyReport(tenantId, today),
    getDailyReport(tenantId, yesterdayIso),
  ])

  return (
    <>
      <MobilePageTitle
        title="Today"
        description={
          <>
            {formatDate(today)}
            {/* When the figures were worked out, so a later sale isn't a surprise.
                Kept together so "06:08" never sits alone on a line. */}
            {todayReport?.computed_at ? <> · <span className="whitespace-nowrap">Updated {formatTime(todayReport.computed_at)}</span></> : null}
          </>
        }
        action={
          <Button asChild variant="ghost" size="sm" leadingIcon={<History />} className="-mr-3 h-11 md:h-11">
            <Link href="/owner-digest/history">History</Link>
          </Button>
        }
      />

      {todayReport ? (
        // Below 380 px the four KPI tiles stack one per row, so a six-figure
        // amount ("GH₵35,050.00") never runs into the divider. Page-level
        // override of the kit StatStrip's two-up grid (lead asked to adopt it).
        <div className="max-[379px]:[&_div.grid-cols-2]:grid-cols-1">
          <DigestCard report={todayReport} yesterday={yesterdayReport ?? null} links />
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<Moon />}
            title="Today’s summary isn’t ready yet"
            description="It’s prepared at the end of each day. Past days are in your history."
            action={
              <Button asChild variant="secondary" className="min-h-11">
                <Link href="/owner-digest/history">View past days</Link>
              </Button>
            }
          />
        </div>
      )}
    </>
  )
}

function isoMinus(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}
