import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { ReportSchedulesClient } from '@/components/reports/report-schedules-client'
import { PageHeader } from '@/components/ui/page-header'
import { REPORTS_CRUMB } from '@/components/reports/report-ui'

export const metadata: Metadata = { title: 'Report Schedules' }

export default async function ReportSchedulesPage() {
  const supabase = await createTenantAdminClientFromHeaders()
  const { data: schedules } = await supabase
    .from('report_schedules')
    .select('*')
    .order('created_at', { ascending: false })

  return (
    <div className="mx-auto w-full max-w-reading">
      <PageHeader
        breadcrumbs={[REPORTS_CRUMB, { label: 'Scheduled reports' }]}
        title="Scheduled reports"
        description="Email CSV reports to your team automatically, on a schedule."
      />
      <ReportSchedulesClient initialSchedules={(schedules ?? []) as any} />
    </div>
  )
}
