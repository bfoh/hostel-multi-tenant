import type { Metadata } from 'next'
import Link from 'next/link'
import { BookOpen, CalendarClock, Receipt } from 'lucide-react'

import { getTaxReturn, getFilingCalendar, type FilingObligation } from '@/lib/data/tax'
import { getTaxFilings, type TaxFilingKind } from '@/lib/data/tax-filings'
import { formatDate, formatDateRange } from '@/lib/format'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import { BudgetMonthPicker } from '@/components/accounting/budget-client'
import { MarkFiledButton } from '@/components/accounting/mark-filed-button'
import {
  Statement, StatementSection, StatementLine, StatementSubtotal, StatementTotal,
} from '@/components/accounting/statement'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { Money } from '@/components/ui/money'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Tax' }

function dueBadge(o: FilingObligation) {
  const n = Math.abs(o.daysUntilDue)
  const days = `${n} ${n === 1 ? 'day' : 'days'}`
  if (o.status === 'overdue') return <Badge tone="danger" dot>{days} overdue</Badge>
  if (o.daysUntilDue === 0) return <Badge tone="warning" dot>Due today</Badge>
  if (o.status === 'due-soon') return <Badge tone="warning" dot>Due in {days}</Badge>
  return <Badge dot>Due in {days}</Badge>
}

export default async function TaxPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>
}) {
  const sp = await searchParams
  const now = new Date()
  // Default to the *previous* month — the one most likely being filed now
  const defaultDate = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const year  = sp.year  ? parseInt(sp.year,  10) : defaultDate.getFullYear()
  const month = sp.month ? parseInt(sp.month, 10) : defaultDate.getMonth() + 1

  const [ret, calendar, filings] = await Promise.all([
    getTaxReturn(year, month),
    getFilingCalendar(),
    getTaxFilings(200),
  ])

  const filedSet = new Set(filings.filter((f) => f.status === 'filed').map((f) => `${f.kind}-${f.period_year}-${f.period_month ?? 0}`))
  function filingKindFor(kind: FilingObligation['kind']): TaxFilingKind {
    if (kind === 'PAYE')  return 'paye'
    if (kind === 'SSNIT') return 'ssnit'
    return 'vat_levies'
  }

  if (!ret) {
    return (
      <Card>
        <EmptyState icon={<Receipt />} title="Tax isn’t available" description="Sign in to a property to see its tax returns." />
      </Card>
    )
  }

  const vatCsv = [
    ['VAT charged (output)',     (ret.vat.charged    / 100).toFixed(2)],
    ['VAT reclaimed (input)',    (ret.vat.reclaimed  / 100).toFixed(2)],
    ['Net VAT due',              (ret.vat.netDue     / 100).toFixed(2)],
    ['NHIL (2.5%)',              (ret.nhil           / 100).toFixed(2)],
    ['GETFund (2.5%)',           (ret.getfund        / 100).toFixed(2)],
    ['PAYE',                     (ret.paye           / 100).toFixed(2)],
    ['SSNIT — employer (13%)',  (ret.ssnitEmployer  / 100).toFixed(2)],
    ['SSNIT — employee (5.5%)', (ret.ssnitEmployee  / 100).toFixed(2)],
    ['Grand total payable',     (ret.grandTotal     / 100).toFixed(2)],
  ]

  const isFiled = (o: FilingObligation) => filedSet.has(`${filingKindFor(o.kind)}-${o.year}-${o.month}`)
  // One primary on the page: the most urgent filing not yet recorded.
  const firstOpen = calendar.find((o) => !isFiled(o))?.id
  const overdueCount = calendar.filter((o) => o.status === 'overdue' && !isFiled(o)).length

  const fileButton = (o: FilingObligation) => (
    <MarkFiledButton
      kind={filingKindFor(o.kind)}
      period_year={o.year}
      period_month={o.month}
      due_date={o.dueDate}
      amount_due={o.amountDue}
      alreadyFiled={isFiled(o)}
      label={o.kind}
      variant={o.id === firstOpen ? 'primary' : 'secondary'}
    />
  )

  return (
    <div className="flex flex-col gap-8">
      <PageHeader className="mb-0"
        title="Tax"
        description="VAT, NHIL, GETFund, PAYE and SSNIT, worked out from your journal"
        actions={
          <Button asChild variant="secondary" leadingIcon={<BookOpen />}>
            <Link href="/accounting/tax/filings">Filing register</Link>
          </Button>
        }
      />

      <section aria-labelledby="filings-heading" className="flex flex-col gap-3">
        <SectionHeader
          title={<span id="filings-heading">Upcoming filings</span>}
          description={
            calendar.length === 0
              ? undefined
              : overdueCount > 0
              ? `${overdueCount} overdue · ${calendar.length} in total`
              : `${calendar.length} coming up`
          }
          className="mb-0"
        />

        {calendar.length === 0 ? (
          <Card><EmptyState size="sm" icon={<CalendarClock />} title="No filings coming up" description="New returns appear here as each period ends." /></Card>
        ) : (
          <>
            <Card className="hidden overflow-hidden md:block">
              <Table caption="Upcoming tax filings">
                <THead>
                  <TR>
                    <TH>Return</TH>
                    <TH>Period</TH>
                    <TH>Due</TH>
                    <TH align="right">Amount</TH>
                    <TH>Status</TH>
                    <TH><span className="sr-only">Actions</span></TH>
                  </TR>
                </THead>
                <TBody>
                  {calendar.map((o) => (
                    <TR key={o.id}>
                      <TD className="font-medium">{o.kind}</TD>
                      <TD muted className="whitespace-nowrap">{o.period}</TD>
                      <TD className="num whitespace-nowrap">{formatDate(o.dueDate)}</TD>
                      <TD align="right"><Money value={o.amountDue} /></TD>
                      <TD>{isFiled(o) ? <Badge tone="success" dot>Filed</Badge> : dueBadge(o)}</TD>
                      <TD actions>
                        <div className="flex items-center justify-end gap-1">
                          <Button asChild variant="ghost" size="sm">
                            <Link href={`/accounting/tax?year=${o.year}&month=${o.month}`}>View return</Link>
                          </Button>
                          {!isFiled(o) && fileButton(o)}
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </Card>

            <div className="flex flex-col gap-3 md:hidden">
              {calendar.map((o) => (
                <Card key={o.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[15px] font-medium text-text-primary">{o.kind}</p>
                      <p className="mt-0.5 text-[13px] text-text-tertiary">{o.period} · due {formatDate(o.dueDate)}</p>
                    </div>
                    <Money value={o.amountDue} className="shrink-0 text-sm font-medium text-text-primary" />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    {isFiled(o) ? <Badge tone="success" dot>Filed</Badge> : dueBadge(o)}
                    {/* View return always sits at the far right so rows scan the same */}
                    <div className="flex items-center gap-1">
                      {!isFiled(o) && fileButton(o)}
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/accounting/tax?year=${o.year}&month=${o.month}`}>View return</Link>
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="return-heading" className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 id="return-heading" className="text-base font-semibold text-text-primary">Return for {ret.monthLabel}</h2>
            <p className="mt-0.5 text-[13px] text-text-tertiary">{formatDateRange(ret.periodStart, ret.periodEnd)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <BudgetMonthPicker year={year} month={month} />
            <ExportCsvButton
              filename={`tax-return-${year}-${String(month).padStart(2, '0')}`}
              headers={['Line', 'Amount (GHS)']}
              rows={vatCsv}
            />
          </div>
        </div>

        <Card className="overflow-hidden">
          <Statement caption={`Tax return for ${ret.monthLabel}`} columns={['Amount']}>
            <StatementSection title="VAT, NHIL and GETFund" span={2} />
            <StatementLine name="VAT charged on sales" values={[ret.vat.charged]} />
            <StatementLine
              name={<>VAT reclaimed on purchases<span className="mt-0.5 block text-[13px] text-text-tertiary">Shows once your chart of accounts has an input VAT account.</span></>}
              values={[ret.vat.reclaimed]}
              muted
            />
            <StatementLine name="Net VAT due" values={[ret.vat.netDue]} />
            <StatementLine name="NHIL (2.5%)" values={[ret.nhil]} />
            <StatementLine name="GETFund (2.5%)" values={[ret.getfund]} />
            <StatementSubtotal label="VAT and levies" values={[ret.vat.netDue + ret.totalLevies]} />

            <StatementSection title="PAYE and SSNIT" span={2} />
            <StatementLine name="PAYE income tax" values={[ret.paye]} />
            <StatementLine name="SSNIT, employer (13%)" values={[ret.ssnitEmployer]} />
            <StatementLine name="SSNIT, employee (5.5%)" values={[ret.ssnitEmployee]} />
            <StatementSubtotal label="Payroll taxes" values={[ret.totalPayroll]} />

            <StatementTotal
              label="Total to pay GRA and SSNIT"
              hint={`Everything owed for ${ret.monthLabel}`}
              values={[ret.grandTotal]}
            />
          </Statement>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle as="h3">Before you file</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-text-secondary marker:text-text-tertiary">
              <li>Reconcile your bank statements up to {formatDate(ret.periodEnd)}.</li>
              <li>Check that payroll for {ret.monthLabel} is marked paid, so its journal entries are posted.</li>
              <li>Compare VAT charged with the revenue on the profit and loss for the same month.</li>
              <li>File and pay on the GRA Taxpayers Portal (taxpayersportal.com).</li>
            </ul>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
