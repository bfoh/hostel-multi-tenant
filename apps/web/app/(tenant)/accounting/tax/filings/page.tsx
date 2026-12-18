import type { Metadata } from 'next'
import Link from 'next/link'
import { FileCheck2 } from 'lucide-react'

import { getTaxFilings, type TaxFilingKind } from '@/lib/data/tax-filings'
import { formatDate } from '@/lib/format'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import { PageHeader } from '@/components/ui/page-header'
import { Card } from '@/components/ui/card'
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { Money } from '@/components/ui/money'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Filing register' }

const KIND_LABEL: Record<TaxFilingKind, string> = {
  vat_levies: 'VAT and levies',
  paye:       'PAYE',
  ssnit:      'SSNIT',
  corporate:  'Corporate tax',
}

export default async function TaxFilingsRegisterPage() {
  const filings = await getTaxFilings(200)

  const csvRows = filings.map((f) => [
    KIND_LABEL[f.kind] ?? f.kind,
    f.period_year,
    f.period_month ?? '',
    f.due_date,
    f.filed_at ? new Date(f.filed_at).toISOString().slice(0, 10) : '',
    f.amount_due === null ? '' : (f.amount_due / 100).toFixed(2),
    f.reference ?? '',
    f.status,
  ])

  const periodLabel = (f: (typeof filings)[number]) =>
    f.period_month ? formatDate(new Date(Date.UTC(f.period_year, f.period_month - 1, 1)), 'month') : `Year ${f.period_year}`

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        breadcrumbs={[{ label: 'Tax', href: '/accounting/tax' }, { label: 'Filing register' }]}
        title="Filing register"
        description="Every return you have recorded, with its GRA reference and the amount filed"
        actions={
          filings.length > 0 ? (
            <ExportCsvButton
              filename="tax-filings"
              headers={['Kind', 'Year', 'Month', 'Due date', 'Filed on', 'Amount due (GHS)', 'GRA reference', 'Status']}
              rows={csvRows}
            />
          ) : undefined
        }
      />

      {filings.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileCheck2 />}
            title="No filings recorded yet"
            description="When you mark a return as filed on the Tax page, it is kept here with its reference."
            action={
              <Button asChild variant="secondary">
                <Link href="/accounting/tax">Go to Tax</Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <Card className="hidden overflow-hidden md:block">
            <Table caption="Tax filings">
              <THead>
                <TR>
                  <TH>Return</TH>
                  <TH>Period</TH>
                  <TH>Due</TH>
                  <TH>Filed</TH>
                  <TH align="right">Amount</TH>
                  <TH>Reference</TH>
                  <TH>Status</TH>
                </TR>
              </THead>
              <TBody>
                {filings.map((f) => (
                  <TR key={f.id}>
                    <TD className="font-medium">{KIND_LABEL[f.kind] ?? f.kind}</TD>
                    <TD muted className="whitespace-nowrap">{periodLabel(f)}</TD>
                    <TD className="num whitespace-nowrap" muted>{formatDate(f.due_date)}</TD>
                    <TD className="num whitespace-nowrap" muted>{f.filed_at ? formatDate(f.filed_at) : '—'}</TD>
                    <TD align="right">{f.amount_due !== null ? <Money value={f.amount_due} /> : '—'}</TD>
                    <TD><span className="ref-number text-[13px] text-text-secondary">{f.reference ?? '—'}</span></TD>
                    <TD><StatusBadge status={f.status} /></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>

          <div className="md:hidden">
            <ListGroup>
              {filings.map((f) => (
                <ListRow
                  key={f.id}
                  title={`${KIND_LABEL[f.kind] ?? f.kind} · ${periodLabel(f)}`}
                  subtitle={f.filed_at ? `Filed ${formatDate(f.filed_at)}${f.reference ? ` · ${f.reference}` : ''}` : `Due ${formatDate(f.due_date)}`}
                  trailing={f.amount_due !== null ? <Money value={f.amount_due} /> : '—'}
                  meta={<StatusBadge status={f.status} />}
                />
              ))}
            </ListGroup>
          </div>
        </>
      )}
    </div>
  )
}
