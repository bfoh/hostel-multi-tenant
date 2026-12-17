import type { Metadata } from 'next'
import { ExportClient } from '@/components/reports/export-client'
import { PageHeader } from '@/components/ui/page-header'
import { REPORTS_CRUMB } from '@/components/reports/report-ui'

export const metadata: Metadata = { title: 'Data Export' }

export default function ExportPage() {
  return (
    <div>
      <PageHeader
        breadcrumbs={[REPORTS_CRUMB, { label: 'Data export' }]}
        title="Data export"
        description="Download your data as CSV files you can open in Excel or Google Sheets."
      />
      <ExportClient />
    </div>
  )
}
