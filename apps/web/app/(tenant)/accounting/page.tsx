import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, CheckCircle2, FileText, Plus, Receipt, Scale, Wallet, TrendingDown, AlertTriangle } from 'lucide-react'

import { getFinancialHealth } from '@/lib/data/accounting'
import { formatDate, formatNumber, formatPercent } from '@/lib/format'
import { TrendChart } from '@/components/accounting/trend-chart'
import { ProfitSummary } from '@/components/accounting/profit-summary'
import { PageHeader } from '@/components/ui/page-header'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

export const metadata: Metadata = { title: 'Accounting' }

export default async function AccountingDashboardPage() {
  const h = await getFinancialHealth()

  if (!h) {
    return (
      <Card>
        <EmptyState
          icon={<Scale />}
          title="Accounting isn’t available"
          description="Sign in to a property to see its books."
        />
      </Card>
    )
  }

  const taxDue = h.vatPayable + h.payeAndSsnitPayable

  // Things the owner should act on, built only from figures already loaded.
  const attention: { href: string; title: string; detail: React.ReactNode; icon: React.ReactNode }[] = []
  if (h.arOutstanding > 0) {
    attention.push({
      href: '/accounting/ar',
      title: 'Chase guest balances',
      detail: <>Guests owe <Money value={h.arOutstanding} /></>,
      icon: <Wallet />,
    })
  }
  if (h.apOutstanding > 0) {
    attention.push({
      href: '/accounting/ap',
      title: 'Pay supplier bills',
      detail: <><Money value={h.apOutstanding} /> unpaid</>,
      icon: <FileText />,
    })
  }
  if (taxDue > 0) {
    attention.push({
      href: '/accounting/tax',
      title: 'Set aside tax',
      detail: <><Money value={taxDue} /> VAT, PAYE and SSNIT owed</>,
      icon: <Receipt />,
    })
  }
  if (h.mtd.netProfit < 0) {
    attention.push({
      href: '/accounting/pnl',
      title: 'This month is running at a loss',
      detail: <>Net <Money value={h.mtd.netProfit} /></>,
      icon: <TrendingDown />,
    })
  }
  if (h.cashRunwayMonths !== null && h.cashRunwayMonths < 3) {
    attention.push({
      href: '/accounting/cash-flow',
      title: 'Cash is running low',
      detail: <>Covers about {formatNumber(h.cashRunwayMonths, 1)} months of average spending (last 3 full months)</>,
      icon: <AlertTriangle />,
    })
  }

  const ratios: { label: string; value: string | null; hint: string; watch: boolean }[] = [
    {
      label: 'Net margin',
      value: h.ratios.netMargin === null ? null : formatPercent(h.ratios.netMargin * 100, 1),
      hint: 'Share of revenue kept as profit this year',
      watch: h.ratios.netMargin !== null && h.ratios.netMargin < 0,
    },
    {
      label: 'Current ratio',
      value: h.ratios.currentRatio === null ? null : `${formatNumber(h.ratios.currentRatio, 2)}×`,
      hint: 'How many times short-term assets cover short-term bills',
      watch: h.ratios.currentRatio !== null && h.ratios.currentRatio < 1.0,
    },
    {
      label: 'Quick ratio',
      value: h.ratios.quickRatio === null ? null : `${formatNumber(h.ratios.quickRatio, 2)}×`,
      hint: 'The same, without stock',
      watch: h.ratios.quickRatio !== null && h.ratios.quickRatio < 0.7,
    },
    {
      label: 'Debt to equity',
      value: h.ratios.debtToEquity === null ? null : formatNumber(h.ratios.debtToEquity, 2),
      hint: 'What you owe for every cedi you own outright',
      watch: h.ratios.debtToEquity !== null && h.ratios.debtToEquity > 2.0,
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        title="Accounting"
        description={<>Your books as at {formatDate(h.asOf)}</>}
        actions={
          <>
            <Button asChild variant="secondary" leadingIcon={<Plus />}>
              <Link href="/accounting/journal/new">Journal entry</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/accounting/pnl">Profit and loss</Link>
            </Button>
          </>
        }
        mobileActions={
          <>
            <Button asChild variant="secondary" size="sm" leadingIcon={<Plus />}>
              <Link href="/accounting/journal/new">Journal entry</Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href="/accounting/pnl">Profit and loss</Link>
            </Button>
          </>
        }
      />

      {h.integrity.totalIssues === 0 ? (
        <p className="-mt-2 flex items-center gap-2 text-[13px] text-text-secondary">
          <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
          Books reconciled: payments, charges, deposits and the journal agree.
        </p>
      ) : (
        <Alert
          tone="danger"
          title={`${h.integrity.totalIssues} ${h.integrity.totalIssues === 1 ? 'problem' : 'problems'} in the books need review`}
        >
          Don’t close or share this period until the payment, balance, deposit or journal differences are fixed.
        </Alert>
      )}

      <StatStrip columns={4}>
        <Stat
          label="Cash and bank"
          value={<Money value={h.cashPosition} tone="auto" />}
          hint={h.cashRunwayMonths !== null ? `About ${formatNumber(h.cashRunwayMonths, 1)} months of average monthly spending (last 3 full months)` : 'No spending in the last 3 full months'}
          href="/accounting/cash-flow"
        />
        <Stat
          label="Owed to you"
          value={<Money value={h.arOutstanding} />}
          hint="Open booking and folio balances"
          href="/accounting/ar"
        />
        <Stat
          label="You owe suppliers"
          value={<Money value={h.apOutstanding} />}
          hint="Unpaid bills"
          href="/accounting/ap"
        />
        <Stat
          label="Tax to pay"
          value={<Money value={taxDue} />}
          hint={<>VAT <Money value={h.vatPayable} /> · PAYE and SSNIT <Money value={h.payeAndSsnitPayable} /></>}
          href="/accounting/tax"
        />
      </StatStrip>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] [&>*]:min-w-0">
        <Card className="min-w-0">
          <CardContent>
            <ProfitSummary mtd={h.mtd} ytd={h.ytd} />
          </CardContent>
        </Card>

        <Card className="flex min-w-0 flex-col">
          <CardHeader>
            <CardTitle as="h2">Needs attention</CardTitle>
            <CardDescription>Open items across your books</CardDescription>
          </CardHeader>
          {attention.length === 0 ? (
            <EmptyState size="sm" icon={<CheckCircle2 />} title="You’re all caught up" description="Nothing is waiting on you right now." />
          ) : (
            <ul role="list" className="mt-3 flex-1 divide-y divide-border-muted border-t border-border-muted">
              {attention.map((a) => (
                <li key={a.href}>
                  <Link
                    href={a.href}
                    className="flex min-h-14 items-start gap-3 px-4 py-3 transition-colors duration-fast hover:bg-surface-raised sm:px-5"
                  >
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-surface-sunken text-text-secondary [&_svg]:size-4" aria-hidden="true">
                      {a.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-text-primary [overflow-wrap:anywhere]">{a.title}</span>
                      <span className="mt-0.5 block text-[13px] text-text-tertiary [overflow-wrap:anywhere]">{a.detail}</span>
                    </span>
                    <ArrowRight className="mt-2 size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <CardFooter className="flex-wrap">
            <Button asChild variant="ghost" size="sm" leadingIcon={<Plus />}>
              <Link href="/accounting/expenses">Record expense</Link>
            </Button>
            <Button asChild variant="ghost" size="sm" leadingIcon={<Plus />}>
              <Link href="/accounting/ap/new">New bill</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>

      <Card>
        <CardHeader
          actions={
            <Button asChild variant="ghost" size="sm" trailingIcon={<ArrowRight />}>
              <Link href="/accounting/pnl">Profit and loss</Link>
            </Button>
          }
        >
          <CardTitle as="h2">Last six months</CardTitle>
          <CardDescription>Revenue and expenses by month, with net profit</CardDescription>
        </CardHeader>
        <CardContent>
          <TrendChart data={h.monthlyTrend} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 [&>*]:min-w-0">
        <TopAccounts
          title="Top revenue this month"
          rows={h.topRevenueMtd}
          href="/accounting/pnl"
          linkLabel="Profit and loss"
          empty="No revenue posted this month yet."
        />
        <TopAccounts
          title="Top expenses this month"
          rows={h.topExpensesMtd}
          href="/accounting/expenses"
          linkLabel="Expenses"
          empty="No expenses posted this month yet."
        />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader
            actions={
              <Button asChild variant="ghost" size="sm" trailingIcon={<ArrowRight />}>
                <Link href="/accounting/balance-sheet">Balance sheet</Link>
              </Button>
            }
          >
            <CardTitle as="h2">Financial position</CardTitle>
            <CardDescription>What you own, owe and keep</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="divide-y divide-border-muted text-sm">
              <PositionRow label="Total assets" value={h.totalAssets} />
              <PositionRow label="Total liabilities" value={h.totalLiabilities} />
              <PositionRow label="Equity" value={h.totalEquity} strong />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle as="h2">Health ratios</CardTitle>
            <CardDescription>Year to date and today’s position</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="divide-y divide-border-muted">
              {ratios.map((r) => (
                <div key={r.label} className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <dt className="text-sm text-text-primary">{r.label}</dt>
                    <p className="mt-0.5 text-[13px] text-text-tertiary">{r.hint}</p>
                  </div>
                  <dd className="flex shrink-0 items-center gap-2">
                    {r.watch && <Badge tone="warning">Watch</Badge>}
                    <span className="num text-sm font-semibold text-text-primary">{r.value ?? '—'}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>

      <p className="text-xs text-text-tertiary">
        Ghana rates used: VAT 15% · NHIL 2.5% · GETFund 2.5% · SSNIT 5.5% employee, 13% employer · GRA PAYE 2024 bands.
      </p>
    </div>
  )
}

function PositionRow({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
      <dt className={strong ? 'font-medium text-text-primary' : 'text-text-secondary'}>{label}</dt>
      <dd className={strong ? 'font-semibold text-text-primary' : 'text-text-primary'}>
        <Money value={value} tone="auto" />
      </dd>
    </div>
  )
}

function TopAccounts({
  title,
  rows,
  href,
  linkLabel,
  empty,
}: {
  title: string
  rows: { account_id: string; code: string; name: string; amount: number }[]
  href: string
  linkLabel: string
  empty: string
}) {
  const max = rows.length > 0 ? Math.max(...rows.map((r) => r.amount)) : 0
  return (
    <Card className="overflow-hidden">
      <CardHeader
        actions={
          <Button asChild variant="ghost" size="sm" trailingIcon={<ArrowRight />}>
            <Link href={href}>{linkLabel}</Link>
          </Button>
        }
      >
        <CardTitle as="h2">{title}</CardTitle>
      </CardHeader>
      {rows.length === 0 ? (
        <EmptyState size="sm" title={empty} />
      ) : (
        <ul role="list" className="mt-3 divide-y divide-border-muted border-t border-border-muted">
          {rows.map((r) => {
            const share = max > 0 ? (r.amount / max) * 100 : 0
            return (
              <li key={r.account_id}>
                <Link
                  href={`/accounting/journal?account=${r.account_id}`}
                  className="block px-4 py-2.5 transition-colors duration-fast hover:bg-surface-raised sm:px-5"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-sm text-text-primary">
                      <span className="num mr-2 text-xs text-text-tertiary">{r.code}</span>
                      {r.name}
                    </span>
                    <Money value={r.amount} className="shrink-0 text-sm font-medium text-text-primary" />
                  </span>
                  <span className="mt-1.5 block h-1 w-full overflow-hidden rounded-full bg-surface-sunken" aria-hidden="true">
                    <span className="block h-full rounded-full bg-brand/60" style={{ width: `${share}%` }} />
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
