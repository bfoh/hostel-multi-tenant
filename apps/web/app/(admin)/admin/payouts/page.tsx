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

/** Show only the last four digits of an account number. */
function maskAccount(no: string | null) {
  if (!no) return '—'
  const digits = no.replace(/\s/g, '')
  return digits.length <= 4 ? digits : `••••${digits.slice(-4)}`
}

/** One status word, the same on desktop and phone. */
function PayoutStatus({ connected }: { connected: boolean }) {
  return connected ? (
    <Badge tone="success" dot>
      Connected
    </Badge>
  ) : (
    <Badge tone="warning" dot>
      Not connected
    </Badge>
  )
}

/** "GCB Bank ••••7890 · Acacia Court Ltd", or null when nothing is set. */
function payoutAccount(r: {
  paystack_settlement_bank: string | null
  paystack_bank_account_no: string | null
  paystack_account_name: string | null
}) {
  const parts = [
    r.paystack_settlement_bank,
    r.paystack_bank_account_no ? maskAccount(r.paystack_bank_account_no) : null,
    r.paystack_account_name,
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(' · ') : null
}

export default async function AdminPayoutsPage() {
  const rows = await getRows()
  const connected = rows.filter((r) => r.paystack_subaccount_code)
  const missing   = rows.filter((r) => !r.paystack_subaccount_code)

  return (
    <div className="w-full">
      <PageHeader
        title="Payouts"
        description="Where each property's guest payments go. Every guest payment settles in full to the property's own bank account through Paystack; Beddilo takes no cut."
      />

      <StatStrip columns={3} className="mb-6">
        <Stat label="Properties" value={formatNumber(rows.length)} hint="On Beddilo" />
        <Stat label="Connected" value={formatNumber(connected.length)} hint={connected.length > 0 ? 'Payouts set up' : 'None set up yet'} />
        <Stat
          label="Missing payout details"
          value={formatNumber(missing.length)}
          tone={missing.length > 0 ? 'warning' : 'default'}
          hint={missing.length > 0 ? 'Can’t receive guest payments yet' : 'All set'}
          className="[@container(max-width:599px)]:col-span-2"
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
                  <TH>Payout account</TH>
                  <TH>Status</TH>
                </TR>
              </THead>
              <TBody>
                {rows.map((r) => (
                  <TR key={r.id} href={`/admin/tenants/${r.id}`}>
                    <TD>
                      <RowLink href={`/admin/tenants/${r.id}`}>{r.name}</RowLink>
                      <span className="ref-number block text-text-tertiary">{r.slug}</span>
                    </TD>
                    <TD label="Payout account">
                      {payoutAccount(r) ? (
                        <>
                          <span className="block text-text-primary">{payoutAccount(r)}</span>
                          {r.paystack_subaccount_code && (
                            <span className="ref-number block text-text-tertiary" title="Paystack payout ID">
                              {r.paystack_subaccount_code}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-text-tertiary">No bank account added</span>
                      )}
                    </TD>
                    <TD label="Status" className="whitespace-nowrap">
                      <PayoutStatus connected={!!r.paystack_subaccount_code} />
                      {r.paystack_subaccount_code && r.paystack_connected_at && (
                        <span className="mt-0.5 block text-xs text-text-tertiary">Since {formatDate(r.paystack_connected_at)}</span>
                      )}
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
                    // Phones: bank and masked number only, so the line never truncates.
                    [r.paystack_settlement_bank, r.paystack_bank_account_no ? maskAccount(r.paystack_bank_account_no) : null]
                      .filter(Boolean)
                      .join(' · ') || 'No bank account added'
                  }
                  meta={<PayoutStatus connected={!!r.paystack_subaccount_code} />}
                />
              ))}
            </ListGroup>
          </div>
        </>
      )}
    </div>
  )
}
