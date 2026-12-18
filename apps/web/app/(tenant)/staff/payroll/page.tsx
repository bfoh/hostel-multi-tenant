import type { Metadata } from 'next'

import { getPayrollRuns } from '@/lib/data/staff'
import { RunPayrollButton } from '@/components/staff/run-payroll-button'
import { StaffNav } from '@/components/staff/staff-nav'
import { PayrollRunsList } from '@/components/payroll/payroll-runs-list'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'Payroll' }

export default async function PayrollPage() {
  const runs = await getPayrollRuns()

  return (
    <div>
      <PageHeader
        title="Payroll"
        description="Monthly pay with Ghana PAYE and SSNIT (5.5% from staff, 13% from you). Take-home is basic pay less SSNIT and PAYE."
        actions={<RunPayrollButton />}
        toolbar={<StaffNav />}
      />
      <PayrollRunsList runs={runs} basePath="/staff/payroll" emptyAction={<RunPayrollButton />} />
    </div>
  )
}
