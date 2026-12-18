import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getLfItemById } from '@/lib/data/lost-found'
import { LfItemForm } from '@/components/lost-found/lf-item-form'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/badge'
import { FormPage } from '@/components/ui/form-layout'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = { title: 'Lost and found item' }

export default async function LfItemDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createTenantAdminClientFromHeaders()

  const [item, { data: occupants }, { data: rooms }] = await Promise.all([
    getLfItemById(id),
    supabase.from('occupants').select('id, first_name, last_name').eq('status', 'active').order('first_name'),
    supabase.from('rooms').select('id, room_number, block').order('room_number'),
  ])

  if (!item) notFound()

  // The description is a sentence; use its first clause as the title.
  const title = item.description.split(/[.,;\n]/)[0].trim().slice(0, 80) || 'Item'
  const facts = [
    item.category ? item.category.charAt(0).toUpperCase() + item.category.slice(1) : null,
    item.found_date ? `Found ${formatDate(item.found_date)}` : null,
    item.found_location,
    item.occupant ? `Belongs to ${item.occupant.first_name} ${item.occupant.last_name}` : null,
    item.claimed_by ? `Collected by ${item.claimed_by}${item.claimed_at ? ` on ${formatDate(item.claimed_at)}` : ''}` : null,
  ].filter(Boolean).join(' · ')

  return (
    <FormPage>
      <PageHeader
        title={title}
        meta={<StatusBadge status={item.status} />}
        description={facts}
        breadcrumbs={[{ label: 'Lost and found', href: '/lost-found' }, { label: title }]}
      />

      <LfItemForm
        occupants={occupants ?? []}
        rooms={rooms ?? []}
        initial={{
          id:             item.id,
          description:    item.description,
          category:       item.category,
          found_date:     item.found_date,
          found_location: item.found_location,
          occupant_id:    item.occupant_id,
          room_id:        item.room_id,
          status:         item.status,
          claimed_by:     item.claimed_by,
          notes:          item.notes,
        }}
      />
    </FormPage>
  )
}
