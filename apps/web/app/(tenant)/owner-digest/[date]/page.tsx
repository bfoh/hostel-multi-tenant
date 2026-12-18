import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { resolveMobileContext } from '@/lib/auth/mobile-context'
import { getDailyReport } from '@/lib/reports/daily'
import { DigestCard } from '../_components/digest-card'
import { PageHeader } from '@/components/ui/page-header'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = { title: 'Owner digest' }
export const dynamic = 'force-dynamic'

interface PageProps { params: Promise<{ date: string }> }

export default async function OwnerDigestDayPage({ params }: PageProps) {
  const { date } = await params
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const ctx = await resolveMobileContext(user.id)
  if (ctx.role !== 'owner' || !ctx.tenantId) redirect('/login')
  const tenantId: string = ctx.tenantId

  const report = await getDailyReport(tenantId, date)
  if (!report) notFound()

  const prevReport = await getDailyReport(tenantId, isoMinus(date, 1))

  return (
    <div className="w-full">
      <PageHeader
        breadcrumbs={[{ label: 'Owner digest', href: '/owner-digest' }, { label: 'Past digests', href: '/owner-digest/history' }, { label: formatDate(date) }]}
        title={formatDate(date, 'long')}
        description="Owner digest"
      />
      <DigestCard report={report} yesterday={prevReport ?? null} />
    </div>
  )
}

function isoMinus(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}
