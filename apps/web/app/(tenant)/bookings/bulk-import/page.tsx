import type { Metadata } from 'next'
import { BulkBookingImportWizard } from '@/components/bookings/bulk-booking-import-wizard'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'Import bookings' }

export default function BulkBookingImportPage() {
  return (
    <div>
      <PageHeader
        title="Import bookings"
        breadcrumbs={[{ label: 'Bookings', href: '/bookings' }, { label: 'Import' }]}
        description="Create many bookings at once from an Excel or CSV file."
      />
      <BulkBookingImportWizard />
    </div>
  )
}
