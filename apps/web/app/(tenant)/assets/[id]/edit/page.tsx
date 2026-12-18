import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { PageHeader } from '@/components/ui/page-header'
import { FormPage } from '@/components/ui/form-layout'

export const metadata: Metadata = { title: 'Edit asset' }

export default async function EditAssetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createTenantAdminClientFromHeaders()

  const [{ data: asset }, { data: rooms }] = await Promise.all([
    supabase
      .from('assets')
      .select('id, name, category, description, brand, model, serial_number, room_id, location_note, purchase_date, purchase_price, supplier, warranty_expiry, condition, status, notes')
      .eq('id', id)
      .single(),
    supabase
      .from('rooms')
      .select('id, room_number, block')
      .order('room_number'),
  ])

  if (!asset) notFound()
  const a = asset as any

  // Dynamically import here to keep this a server component
  const { AssetForm } = await import('@/components/assets/asset-form')

  const initial = {
    id:                   a.id,
    name:                 a.name,
    category:             a.category,
    description:          a.description,
    brand:                a.brand,
    model:                a.model,
    serial_number:        a.serial_number,
    room_id:              a.room_id,
    location_note:        a.location_note,
    purchase_date:        a.purchase_date,
    purchase_price_ghs:   a.purchase_price ? (a.purchase_price / 100).toFixed(2) : '',
    supplier:             a.supplier,
    warranty_expiry:      a.warranty_expiry,
    condition:            a.condition,
    status:               a.status,
    notes:                a.notes,
  }

  return (
    <FormPage>
      <PageHeader
        title="Edit asset"
        description={a.name}
        breadcrumbs={[{ label: 'Assets', href: '/assets' }, { label: a.name, href: `/assets/${a.id}` }, { label: 'Edit' }]}
      />
      <AssetForm rooms={rooms ?? []} initial={initial} />
    </FormPage>
  )
}
