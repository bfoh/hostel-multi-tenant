import type { Metadata } from 'next'
import { BulkImportWizard } from '@/components/occupants/bulk-import-wizard'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'Import occupants' }

export default function BulkImportPage() {
  return (
    <div className="mx-auto w-full max-w-reading">
      <PageHeader
        breadcrumbs={[{ label: 'Occupants', href: '/occupants' }, { label: 'Import' }]}
        title="Import occupants"
        description="Add many people at once from an Excel or CSV file."
      />
      <BulkImportWizard />
    </div>
  )
}
