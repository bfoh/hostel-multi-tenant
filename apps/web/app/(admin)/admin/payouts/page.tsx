import type { Metadata } from 'next'
import { Wallet } from 'lucide-react'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { RowLink, TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { formatDate, formatNumber } from '@/lib/format'
import { createAdminClient } from '@/lib/supabase/admin'

export const metadata: Metadata = { title: 'Payouts — Platform admin' }
export const dynamic = 'force-dynamic'

interface Row {
  id: string
  name: string
  slug: string
  status: string
  paystack_subaccount_code: string | null
  paystack_settlement_bank: string | null
  paystack_bank_account_no: string | null
  paystack_account_name: string | null
  paystack_connected_at: string | null
}

async function getRows(): Promise<Row[]> {
  const admin = createAdminClient()
  const { data } = await admin
    .from('tenants')
    .select(`
      id, name, slug, status,
      paystack_subaccount_code, paystack_settlement_bank,
      paystack_bank_account_no, paystack_account_name, paystack_connected_at
    `)
    .order('created_at', { ascending: false })
    .limit(500)
  return (data ?? []) as Row[]
}

function NotSet({ children = 'Not set' }: { children?: React.ReactNode }) {
  return <span className="font-medium text-warning">{children}</span>
}

export default async function AdminPayoutsPage() {
  const rows = await getRows()
  const connected = rows.filter((r) => r.paystack_subaccount_code)
  const missing   = rows.filter((r) => !r.paystack_subaccount_code)

  return (
    <div className="mx-auto max-w-page">
      <PageHeader
        title="Payouts"
        description="Paystack subaccounts that route guest payments (Flow B). Each guest charge settles in full to the property's own bank; the platform takes no cut."
      />

      <StatStrip columns={3} className="mb-6">
        <Stat label="Properties" value={formatNumber(rows.length)} />
        <Stat label="Connected" value={formatNumber(connected.length)} hint="Payouts set up" />
        <Stat
          label="Missing payout details"
          value={formatNumber(missing.length)}
          tone={missing.length > 0 ? 'warning' : 'default'}
          hint={missing.length > 0 ? 'Can’t receive guest payments yet' : 'All set'}
        />
      </StatStrip>

      <SectionHeader title="All properties" />
      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={<Wallet />} title="No properties yet" />
        </Card>
      ) : (
        <>
          <TableCard className="hidden md:block">
            <Table caption="Payout details by property">
              <THead>
                <TR>
                  <TH>Property</TH>
                  <TH>Bank</TH>
                  <TH>Account number</TH>
                  <TH className="hidden lg:table-cell">Account name</TH>
                  <TH className="hidden xl:table-cell">Subaccount code</TH>
                  <TH>Connected</TH>
                </TR>
              </THead>
              <TBody>
                {rows.map((r) => (
                  <TR key={r.id} href={`/admin/tenants/${r.id}`}>
                    <TD>
                      <RowLink href={`/admin/tenants/${r.id}`}>{r.name}</RowLink>
                      <span className="ref-number block text-text-tertiary">{r.slug}</span>
                    </TD>
                    <TD muted>{r.paystack_settlement_bank ?? <NotSet />}</TD>
                    <TD className="ref-number text-text-secondary">{r.paystack_bank_account_no ?? '—'}</TD>
                    <TD muted className="hidden lg:table-cell">{r.paystack_account_name ?? '—'}</TD>
                    <TD className="ref-number hidden text-text-tertiary xl:table-cell">{r.paystack_subaccount_code ?? '—'}</TD>
                    <TD muted className="whitespace-nowrap">
                      {r.paystack_connected_at ? formatDate(r.paystack_connected_at) : <NotSet>Never</NotSet>}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableCard>
          <div className="md:hidden">
            <ListGroup>
              {rows.map((r) => (
                <ListRow
                  key={r.id}
                  href={`/admin/tenants/${r.id}`}
                  title={r.name}
                  subtitle={
                    r.paystack_subaccount_code
                      ? `${r.paystack_settlement_bank ?? 'Bank not set'} · ${r.paystack_bank_account_no ?? '—'}`
                      : 'No payout details'
                  }
                  meta={
                    r.paystack_subaccount_code ? (
                      <Badge tone="success" dot>Connected</Badge>
                    ) : (
                      <Badge tone="warning" dot>Missing</Badge>
                    )
                  }
                />
              ))}
            </ListGroup>
          </div>
        </>
      )}
    </div>
  )
}
