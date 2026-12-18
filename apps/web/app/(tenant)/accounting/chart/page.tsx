import type { Metadata } from 'next'
import { Lock } from 'lucide-react'

import { getChartOfAccounts, getTrialBalance } from '@/lib/data/accounting'
import { PageHeader } from '@/components/ui/page-header'
import { Money } from '@/components/ui/money'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Chart of accounts' }

const TYPE_ORDER = ['asset', 'liability', 'equity', 'revenue', 'expense'] as const
const TYPE_LABELS: Record<string, string> = {
  asset:     'Assets',
  liability: 'Liabilities',
  equity:    'Equity',
  revenue:   'Revenue',
  expense:   'Expenses',
}

function SystemMark() {
  // A plain title, not the Radix Tooltip: the tooltip hydrated differently
  // inside this server-rendered table and threw a hydration error.
  return (
    <span
      title="System account: created by Beddilo and used for automatic postings"
      className="inline-flex size-6 items-center justify-center rounded text-text-tertiary"
    >
      <Lock className="size-3.5" aria-hidden="true" />
      <span className="sr-only">System account</span>
    </span>
  )
}

export default async function ChartOfAccountsPage() {
  const [accounts, tb] = await Promise.all([
    getChartOfAccounts(),
    getTrialBalance(),
  ])

  const balanceByAccount = new Map(tb.map((l) => [l.account_id, l.balance]))

  const grouped = TYPE_ORDER.map((type) => {
    const list = accounts.filter((a) => a.type === type)
    return {
      type,
      label: TYPE_LABELS[type],
      accounts: list,
      total: list.reduce((sum, a) => sum + (balanceByAccount.get(a.id) ?? 0), 0),
    }
  })

  return (
    <div>
      <PageHeader
        title="Chart of accounts"
        description={`${accounts.length} active accounts. Balances are all-time totals. Open an account to see its journal entries.`}
      />

      {accounts.length === 0 ? (
        <TableCard>
          <EmptyState title="No accounts yet" description="Your chart of accounts is set up when accounting is switched on for this property." />
        </TableCard>
      ) : (
        <>
          <TableCard className="hidden md:block">
            <Table caption="Chart of accounts">
              <colgroup>
                <col className="w-[88px]" />
                <col />
                <col className="w-[48px]" />
                <col className="w-[160px]" />
              </colgroup>
              <THead>
                <TR>
                  <TH>Code</TH>
                  <TH>Account</TH>
                  <TH><span className="sr-only">System</span></TH>
                  <TH align="right">Balance</TH>
                </TR>
              </THead>
              {grouped.map((group) => (
                <TBody key={group.type}>
                  <TR className="bg-surface-raised hover:bg-surface-raised">
                    <TD colSpan={3} className="h-10 font-semibold text-text-primary">
                      {group.label}
                      <span className="ml-2 text-[13px] font-normal text-text-tertiary">
                        {group.accounts.length} {group.accounts.length === 1 ? 'account' : 'accounts'}
                      </span>
                    </TD>
                    <TD align="right" className="h-10 font-semibold">
                      <Money value={group.total} />
                    </TD>
                  </TR>
                  {group.accounts.length === 0 ? (
                    <TR>
                      <TD colSpan={4} muted className="text-[13px]">No accounts in this group.</TD>
                    </TR>
                  ) : (
                    group.accounts.map((acct) => {
                      const balance = balanceByAccount.get(acct.id) ?? 0
                      const href = `/accounting/journal?account=${acct.id}`
                      return (
                        <TR key={acct.id} href={href}>
                          <TD className="num text-[13px] text-text-tertiary">
                            <RowLink href={href} className="font-normal text-text-tertiary">{acct.code}</RowLink>
                          </TD>
                          <TD>{acct.name}</TD>
                          <TD actions>{acct.is_system ? <SystemMark /> : null}</TD>
                          <TD align="right">
                            {balance !== 0 ? <Money value={balance} tone="auto" /> : <span className="text-text-placeholder">—</span>}
                          </TD>
                        </TR>
                      )
                    })
                  )}
                </TBody>
              ))}
            </Table>
          </TableCard>

          <div className="flex flex-col gap-5 md:hidden">
            {grouped.map((group) => (
              <ListGroup
                key={group.type}
                title={`${group.label} · ${group.accounts.length}`}
                action={<Money value={group.total} className="text-[13px] font-semibold text-text-primary" />}
              >
                {group.accounts.length === 0 ? (
                  <ListRow title="No accounts in this group" />
                ) : (
                  group.accounts.map((acct) => {
                    const balance = balanceByAccount.get(acct.id) ?? 0
                    return (
                      <ListRow
                        key={acct.id}
                        href={`/accounting/journal?account=${acct.id}`}
                        title={<span className="block whitespace-normal [overflow-wrap:anywhere]">{acct.name}</span>}
                        subtitle={acct.is_system ? `${acct.code} · System account` : acct.code}
                        trailing={balance !== 0 ? <Money value={balance} tone="auto" /> : <span className="text-text-placeholder">—</span>}
                      />
                    )
                  })
                )}
              </ListGroup>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
