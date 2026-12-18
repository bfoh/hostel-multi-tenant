import type { Metadata } from 'next'
import { getServerTenantId } from '@/lib/auth/tenant'
import { createAdminClient } from '@/lib/supabase/admin'
import { notFound } from 'next/navigation'
import { ShiftCloseoutForm } from './closeout-form'
import { CloseoutStatus, Discrepancy } from './closeout-status'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { Money } from '@/components/ui/money'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = { title: 'Shift close-out' }

export default async function ShiftCloseoutPage() {
  const tenantId = await getServerTenantId()
  if (!tenantId) notFound()

  const supabase = createAdminClient()
  const today = new Date().toISOString().slice(0, 10)

  // Get recent close-outs for this tenant
  const { data: recentCloseouts } = await supabase
    .from('shift_closeouts')
    .select('id, shift_date, system_cash, declared_cash, discrepancy, system_digital, payment_count, status, created_at')
    .eq('tenant_id', tenantId)
    .order('shift_date', { ascending: false })
    .limit(10)

  const rows = (recentCloseouts ?? []) as any[]

  return (
    <div>
      <PageHeader
        title="Shift close-out"
        description="End your shift by counting the cash. We check it against the cash payments recorded today."
      />

      <div className="flex flex-col gap-8">
        <div className="w-full max-w-form">
          <ShiftCloseoutForm today={today} />
        </div>

        {rows.length > 0 && (
          <section>
            <SectionHeader title="Recent close-outs" className="mb-3" />
            <TableCard className="hidden md:block">
              <Table caption="Recent close-outs">
                <THead>
                  <TR>
                    <TH>Date</TH>
                    <TH align="right">Recorded cash</TH>
                    <TH align="right">Counted</TH>
                    <TH align="right">Difference</TH>
                    <TH>Status</TH>
                  </TR>
                </THead>
                <TBody>
                  {rows.map((c: any) => (
                    <TR key={c.id}>
                      <TD className="whitespace-nowrap">{formatDate(c.shift_date)}</TD>
                      <TD align="right" muted><Money value={c.system_cash ?? 0} /></TD>
                      <TD align="right"><Money value={c.declared_cash ?? 0} /></TD>
                      <TD align="right"><Discrepancy value={c.discrepancy} /></TD>
                      <TD><CloseoutStatus status={c.status} /></TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </TableCard>
            <ListGroup inset className="md:hidden">
              {rows.map((c: any) => (
                <ListRow
                  key={c.id}
                  title={formatDate(c.shift_date)}
                  subtitle={<>Counted <Money value={c.declared_cash ?? 0} /> of <Money value={c.system_cash ?? 0} /></>}
                  trailing={<Discrepancy value={c.discrepancy} />}
                  meta={<CloseoutStatus status={c.status} />}
                />
              ))}
            </ListGroup>
          </section>
        )}
      </div>
    </div>
  )
}
