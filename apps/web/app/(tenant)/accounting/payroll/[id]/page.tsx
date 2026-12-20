import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getPayrollRegister } from '@/lib/data/payroll-register'
import { formatDate } from '@/lib/format'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import { payrollPeriodLabel } from '@/components/payroll/payroll-runs-list'
import { PayrollRunSummary, PayrollRunTable, type PayrollLine, type PayrollTotals } from '@/components/payroll/payroll-run-detail'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Download } from 'lucide-react'
import { DocumentLink } from '@/components/documents/document-link'
import { signedDocumentHref } from '@/lib/documents/server'

export const metadata: Metadata = { title: 'Payroll register' }

export default async function PayrollRegisterPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const r = await getPayrollRegister(id)
  if (!r) notFound()

  const csvRows = r.lines.map((l) => [
    l.staff_name,
    l.employee_id ?? '',
    l.ssnit_number ?? '',
    (l.basic_salary    / 100).toFixed(2),
    (l.allowances      / 100).toFixed(2),
    (l.gross_pay       / 100).toFixed(2),
    (l.ssnit_employee  / 100).toFixed(2),
    (l.paye_tax        / 100).toFixed(2),
    (l.other_deductions/ 100).toFixed(2),
    (l.total_deductions/ 100).toFixed(2),
    (l.net_salary      / 100).toFixed(2),
    (l.ssnit_employer  / 100).toFixed(2),
  ])

  const lines: PayrollLine[] = r.lines.map((l) => ({
    key: l.staff_id,
    name: l.staff_name,
    // SSNIT numbers stay in the CSV export; the name cell keeps one short line
    subtitle: l.employee_id ? `Staff ID ${l.employee_id}` : null,
    href: null,
    basic: l.basic_salary,
    allowances: l.allowances,
    gross: l.gross_pay,
    ssnit_employee: l.ssnit_employee,
    paye: l.paye_tax,
    other: l.other_deductions,
    net: l.net_salary,
    ssnit_employer: l.ssnit_employer,
  }))
  const totals: PayrollTotals = {
    basic: r.totals.basic,
    allowances: r.totals.allowances,
    gross: r.totals.gross,
    ssnit_employee: r.totals.ssnit_employee,
    paye: r.totals.paye_tax,
    other: r.totals.other_deductions,
    deductions: r.totals.total_deductions,
    net: r.totals.net,
    ssnit_employer: r.totals.ssnit_employer,
  }
  const title = payrollPeriodLabel(r.period_start, r.period_end)

  return (
    <div>
      <PageHeader
        title={title}
        breadcrumbs={[{ label: 'Payroll register', href: '/accounting/payroll' }, { label: title }]}
        meta={
          <>
            <StatusBadge status={r.status} />
            {r.paid_at && <span className="text-sm text-text-secondary">Paid {formatDate(r.paid_at)}</span>}
          </>
        }
        actions={
          <>
          <Button asChild variant="secondary" leadingIcon={<Download />}>
            <DocumentLink href={await signedDocumentHref(`/api/payroll/${id}/payslip`)}>Payslips</DocumentLink>
          </Button>
          <ExportCsvButton
            filename={`payroll-${r.period_start}-${r.period_end}`}
            headers={['Employee', 'Emp ID', 'SSNIT #', 'Basic', 'Allowances', 'Gross', 'SSNIT 5.5%', 'PAYE', 'Other ded.', 'Total ded.', 'Net pay', 'SSNIT employer 13%']}
            rows={csvRows}
          />
          </>
        }
      />

      <PayrollRunSummary totals={totals} people={lines.length} />
      <PayrollRunTable lines={lines} totals={totals} caption={`Payroll register for ${title}`} />

      <p className="mt-4 text-[13px] text-text-tertiary">
        Ghana rates: SSNIT 5.5% of basic from staff and 13% from you; PAYE on GRA 2024 bands.
        The salary entry posts to your books when this run is marked paid.
      </p>
    </div>
  )
}
