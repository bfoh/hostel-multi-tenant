import type { Metadata } from 'next'

import { AddStaffForm } from '@/components/staff/add-staff-form'
import { PageHeader } from '@/components/ui/page-header'
import { FormPage } from '@/components/ui/form-layout'

export const metadata: Metadata = { title: 'Add staff member' }

export default function NewStaffPage() {
  return (
    <FormPage>
      <PageHeader
        breadcrumbs={[{ label: 'Staff', href: '/staff' }, { label: 'Add staff member' }]}
        title="Add staff member"
        description="Only the name, email and role are needed now. You can add pay and ID details later."
      />
      <AddStaffForm />
    </FormPage>
  )
}
