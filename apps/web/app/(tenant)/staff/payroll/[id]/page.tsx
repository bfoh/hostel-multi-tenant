import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Download } from 'lucide-react'

import { getPayrollRunById } from '@/lib/data/staff'
import { formatDate } from '@/lib/format'
import { PayrollStatusButton } from '@/components/staff/payroll-status-button'
import { payrollPeriodLabel } from '@/components/payroll/payroll-runs-list'
import { PayrollRunSummary, PayrollRunTable, sumPayrollLines, type PayrollLine } from '@/components/payroll/payroll-run-detail'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/badge'
import { StickyActionBar } from '@/components/ui/mobile-nav'
import { DocumentLink } from '@/components/documents/document-link'
import { signedDocumentHref } from '@/lib/documents/server'

export const metadata: Metadata = { title: 'Payroll run' }

export default async function PayrollRunPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const run = await getPayrollRunById(id)

  if (!run) notFound()

  const items = Array.isArray(run.items) ? run.items : []
  const lines: PayrollLine[] = items.map(item => {
    const s = Array.isArray(item.staff) ? item.staff[0] : item.staff
    const basic = item.basic_salary ?? 0
    const allowances = item.allowances ?? 0
    return {
      key: item.id,
      name: s ? `${s.first_name} ${s.last_name}` : 'Former staff member',
      subtitle: s?.job_title ?? null,
      href: s ? `/staff/${s.id}?tab=payroll` : null,
      basic,
      allowances,
      gross: basic + allowances,
      ssnit_employee: item.ssnit_employee ?? 0,
      paye: item.paye_tax ?? 0,
      other: item.other_deductions ?? 0,
      net: item.net_salary ?? 0,
      ssnit_employer: item.ssnit_employer ?? 0,
    }
  })
  const totals = sumPayrollLines(lines)
  const title = payrollPeriodLabel(run.period_start, run.period_end)
  const canAdvance = run.status === 'draft' || run.status === 'approved'

  return (
    <div className={canAdvance ? 'pb-24 md:pb-0' : undefined}>
      <PageHeader
        title={title}
        breadcrumbs={[{ label: 'Staff', href: '/staff' }, { label: 'Payroll', href: '/staff/payroll' }, { label: title }]}
        meta={
          <>
            <StatusBadge status={run.status} />
            {run.paid_at && <span className="text-sm text-text-secondary">Paid {formatDate(run.paid_at)}</span>}
          </>
        }
        actions={
          <>
            <Button asChild variant="secondary" leadingIcon={<Download />}>
              <DocumentLink href={await signedDocumentHref(`/api/payroll/${id}/payslip`)}>Payslips</DocumentLink>
            </Button>
            {canAdvance && <span className="hidden md:inline-flex"><PayrollStatusButton runId={id} currentStatus={run.status} /></span>}
          </>
        }
      />

      <PayrollRunSummary totals={totals} people={lines.length} />
      <PayrollRunTable lines={lines} totals={totals} caption={`Payroll for ${title}`} />

      {run.notes && (
        <p className="mt-4 text-sm text-text-secondary"><span className="font-medium text-text-primary">Note:</span> {run.notes}</p>
      )}

      {canAdvance && (
        <StickyActionBar aboveTabBar inlineOnDesktop={false} className="md:hidden">
          <PayrollStatusButton runId={id} currentStatus={run.status} block />
        </StickyActionBar>
      )}
    </div>
  )
}
