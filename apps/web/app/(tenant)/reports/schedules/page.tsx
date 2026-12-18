import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { ReportSchedulesClient } from '@/components/reports/report-schedules-client'
import { REPORTS_CRUMB } from '@/components/reports/report-ui'

export const metadata: Metadata = { title: 'Scheduled reports' }

export default async function ReportSchedulesPage() {
  const supabase = await createTenantAdminClientFromHeaders()
  const { data: schedules } = await supabase
    .from('report_schedules')
    .select('*')
    .order('created_at', { ascending: false })

  return (
    <div className="w-full">
      {/* The header lives in the client so "New schedule" can sit beside the title. */}
      <ReportSchedulesClient
        initialSchedules={(schedules ?? []) as any}
        breadcrumbs={[REPORTS_CRUMB, { label: 'Scheduled reports' }]}
      />
    </div>
  )
}
