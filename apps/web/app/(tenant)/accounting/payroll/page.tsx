import type { Metadata } from 'next'
import Link from 'next/link'

import { getPayrollRunsList } from '@/lib/data/payroll-register'
import { PayrollRunsList } from '@/components/payroll/payroll-runs-list'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = { title: 'Payroll register' }

export default async function PayrollRegisterIndexPage() {
  const runs = await getPayrollRunsList()

  return (
    <div>
      <PageHeader
        title="Payroll register"
        description="Each run, person by person, for your GRA PAYE and SSNIT returns."
        actions={<Button asChild variant="secondary"><Link href="/staff/payroll">Run payroll</Link></Button>}
      />
      <PayrollRunsList
        runs={runs}
        basePath="/accounting/payroll"
        emptyDescription="Payroll runs appear here once you run payroll from Staff."
        emptyAction={<Button asChild><Link href="/staff/payroll">Go to staff payroll</Link></Button>}
      />
    </div>
  )
}
