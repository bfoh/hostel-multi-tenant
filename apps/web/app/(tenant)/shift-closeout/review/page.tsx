import type { Metadata } from 'next'
import Link from 'next/link'
import { CheckCircle2, SearchX } from 'lucide-react'
import { getServerTenantId } from '@/lib/auth/tenant'
import { createAdminClient } from '@/lib/supabase/admin'
import { notFound } from 'next/navigation'
import { CloseoutActions } from './closeout-actions'
import { CloseoutStatus, Discrepancy } from '../closeout-status'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Money } from '@/components/ui/money'
import { EmptyState } from '@/components/ui/feedback'
import { LinkTabs } from '@/components/ui/tabs'
import { TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = { title: 'Review close-outs' }

export default async function CloseoutReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  const tenantId = await getServerTenantId()
  if (!tenantId) notFound()

  const { filter = 'all' } = await searchParams
  const supabase = createAdminClient()

  let query = supabase
    .from('shift_closeouts')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('shift_date', { ascending: false })
    .limit(50)

  if (filter === 'flagged') {
    query = query.eq('status', 'flagged')
  } else if (filter === 'pending') {
    query = query.in('status', ['pending', 'flagged'])
  }

  const { data } = await query
  const closeouts = (data ?? []) as any[]

  // Get staff names
  const staffIds = [...new Set((closeouts as any[] ?? []).map((c: any) => c.staff_id as string).filter(Boolean))]
  const { data: members } = await supabase
    .from('tenant_members')
    .select('user_id, user:auth_user_id(email, raw_user_meta_data)')
    .eq('tenant_id', tenantId)
    .in('user_id', staffIds.length > 0 ? staffIds : ['_none_'])

  const nameMap = new Map<string, string>()
  for (const m of members ?? []) {
    const meta = (m as any).user?.raw_user_meta_data ?? {}
    nameMap.set(m.user_id, meta.full_name ?? meta.name ?? (m as any).user?.email ?? 'Unknown')
  }

  const flaggedCount = (closeouts ?? []).filter(c => c.status === 'flagged').length
  const pendingCount = (closeouts ?? []).filter(c => c.status === 'pending').length

  const approvedCount = closeouts.filter(c => c.status === 'approved').length
  // staff_id can be missing on old rows; never show a raw id.
  const staffName = (c: any) => (c.staff_id && nameMap.get(c.staff_id)) || 'Front desk staff'
  const tabHref = (f: string) => `/shift-closeout/review?filter=${f}`

  return (
    <div>
      <PageHeader
        title="Review close-outs"
        breadcrumbs={[{ label: 'Shift close-out', href: '/shift-closeout' }, { label: 'Review' }]}
        description="Check each shift’s cash count and approve it. A close-out is flagged when it’s off by more than 5% or GH₵50."
      />

      <LinkTabs
        aria-label="Filter close-outs"
        className="mb-4"
        active={tabHref(['pending', 'flagged'].includes(filter) ? filter : 'all')}
        items={[
          { href: tabHref('all'), label: 'All' },
          { href: tabHref('pending'), label: 'Awaiting review', count: pendingCount + flaggedCount },
          { href: tabHref('flagged'), label: 'Flagged', count: flaggedCount },
        ]}
      />

      {closeouts.length === 0 ? (
        <Card>
          {filter === 'all' ? (
            <EmptyState icon={<CheckCircle2 />} title="No close-outs yet" description="Close-outs appear here when staff end their shifts." />
          ) : (
            <EmptyState
              icon={<SearchX />}
              title="Nothing to review"
              description={`${approvedCount ? 'Every close-out here has been approved.' : 'No close-outs need your attention.'}`}
              action={<Button variant="secondary" asChild><Link href={tabHref('all')}>See all close-outs</Link></Button>}
            />
          )}
        </Card>
      ) : (
        <>
          <TableCard className="hidden md:block">
            <Table caption="Shift close-outs">
              <THead>
                <TR>
                  <TH>Date</TH>
                  <TH>Staff</TH>
                  <TH align="right">Recorded</TH>
                  <TH align="right">Counted</TH>
                  <TH align="right">Difference</TH>
                  <TH>Status</TH>
                  <TH className="hidden lg:table-cell">Notes</TH>
                  <TH align="right"><span className="sr-only">Actions</span></TH>
                </TR>
              </THead>
              <TBody>
                {closeouts.map((c) => (
                  <TR key={c.id}>
                    <TD className="whitespace-nowrap">{formatDate(c.shift_date)}</TD>
                    <TD>{staffName(c)}</TD>
                    <TD align="right" muted><Money value={c.system_cash ?? 0} /></TD>
                    <TD align="right"><Money value={c.declared_cash ?? 0} /></TD>
                    <TD align="right"><Discrepancy value={c.discrepancy} /></TD>
                    <TD><CloseoutStatus status={c.status} /></TD>
                    <TD muted className="hidden max-w-[16rem] truncate lg:table-cell">{c.notes ?? '—'}</TD>
                    <TD actions>{c.status !== 'approved' && <CloseoutActions closeoutId={c.id} />}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableCard>

          <ul className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface md:hidden">
            {closeouts.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium text-text-primary">{formatDate(c.shift_date)}</p>
                    <p className="text-[13px] text-text-tertiary">{staffName(c)}</p>
                  </div>
                  <CloseoutStatus status={c.status} />
                </div>
                <p className="text-sm text-text-secondary">
                  Counted <Money value={c.declared_cash ?? 0} /> of <Money value={c.system_cash ?? 0} /> · <Discrepancy value={c.discrepancy} />
                </p>
                {c.notes && <p className="text-[13px] text-text-tertiary">{c.notes}</p>}
                {c.status !== 'approved' && <div><CloseoutActions closeoutId={c.id} /></div>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
