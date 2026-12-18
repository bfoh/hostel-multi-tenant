import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getStaffById } from '@/lib/data/staff'
import { StaffEditForm } from '@/components/staff/staff-edit-form'
import { PageHeader } from '@/components/ui/page-header'
import { FormPage } from '@/components/ui/form-layout'

export const metadata: Metadata = { title: 'Edit staff member' }

export default async function EditStaffPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const staff = await getStaffById(id)
  if (!staff) notFound()
  const name = `${staff.first_name} ${staff.last_name}`

  return (
    <FormPage>
      <PageHeader
        breadcrumbs={[{ label: 'Staff', href: '/staff' }, { label: name, href: `/staff/${id}` }, { label: 'Edit' }]}
        title={`Edit ${name}`}
        description="Changes apply from the next payroll run."
      />
      <StaffEditForm staffId={id} initial={staff} />
    </FormPage>
  )
}
