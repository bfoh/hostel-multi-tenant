import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { resolveMobileContext } from '@/lib/auth/mobile-context'
import { getDailyReport, getTenantToday } from '@/lib/reports/daily'
import { DigestCard } from './_components/digest-card'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { formatDate } from '@/lib/format'
import { History, CalendarClock } from 'lucide-react'

export const metadata: Metadata = { title: 'Daily digest' }
export const dynamic = 'force-dynamic'

/**
 * Today's digest for tenant owners on the mobile app.
 *
 * Layout already gated to owner role; here we resolve the tenant from
 * the current user's tenant_members row (more reliable than x-tenant-id
 * on cold mobile launch — same approach as getOccupantSession).
 */
export default async function OwnerDigestTodayPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const ctx = await resolveMobileContext(user.id)
  if (ctx.role !== 'owner' || !ctx.tenantId) redirect('/login')
  const tenantId: string = ctx.tenantId

  const today          = await getTenantToday(tenantId)
  const yesterdayIso   = isoMinus(today, 1)
  const [todayReport, yesterdayReport] = await Promise.all([
    getDailyReport(tenantId, today),
    getDailyReport(tenantId, yesterdayIso),
  ])

  return (
    <div className="mx-auto w-full max-w-reading">
      <PageHeader
        title="Today"
        description={formatDate(today, 'long')}
        actions={
          <Button variant="secondary" asChild>
            <Link href="/owner-digest/history">
              <History aria-hidden="true" />
              History
            </Link>
          </Button>
        }
      />

      {todayReport ? (
        <DigestCard report={todayReport} yesterday={yesterdayReport ?? null} />
      ) : (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<CalendarClock />}
            title="Today’s summary isn’t ready yet"
            description="It’s prepared at the end of each day. Check back later, or open a past day."
            action={
              <Button variant="secondary" asChild>
                <Link href="/owner-digest/history">View past digests</Link>
              </Button>
            }
          />
        </div>
      )}
    </div>
  )
}

function isoMinus(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}
