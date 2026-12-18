import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus, Shapes } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { DeleteCategoryButton } from '@/components/rooms/delete-category-button'
import { amenityLabel } from '@/components/rooms/amenity-label'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableCard, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'

export const metadata: Metadata = { title: 'Room types' }

async function getCategories() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return []

  const supabase = createAdminClient()
  const { data } = await supabase
    .from('room_categories')
    .select('id, name, type, base_rate, rate_unit, capacity, amenities, description, is_active, sort_order')
    .eq('tenant_id', tenantId)
    .order('sort_order')
  return data ?? []
}

const typeLabel = (t: string | null) => (t ? t.charAt(0).toUpperCase() + t.slice(1).replace(/_/g, ' ') : '—')
const beds = (n: number) => `${n} ${n === 1 ? 'bed' : 'beds'}`

function Amenities({ list }: { list: string[] }) {
  if (!list?.length) return <span className="text-text-tertiary">—</span>
  const shown = list.slice(0, 3)
  return (
    <span className="flex flex-wrap items-center gap-1">
      {shown.map((a) => <Badge key={a}>{amenityLabel(a)}</Badge>)}
      {list.length > 3 && <span className="text-xs text-text-tertiary">+{list.length - 3} more</span>}
    </span>
  )
}

export default async function RoomCategoriesPage() {
  const categories = await getCategories()

  const newButton = (
    <Button asChild leadingIcon={<Plus />}>
      <Link href="/rooms/categories/new">New room type</Link>
    </Button>
  )

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Rooms', href: '/rooms' }, { label: 'Room types' }]}
        title="Room types"
        description="Each type sets the price, number of beds and amenities for the rooms that use it."
        actions={categories.length > 0 ? newButton : undefined}
      />

      {categories.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<Shapes />}
            title="No room types yet"
            description="Create a type such as “4-in-a-room” or “Executive single” with its price. Then add rooms to it."
            action={newButton}
          />
        </div>
      ) : (
        <>
          <TableCard className="hidden md:block">
            <Table caption="Room types">
              <THead>
                <TR>
                  <TH>Name</TH>
                  <TH>Type</TH>
                  <TH>Beds</TH>
                  <TH className="hidden lg:table-cell">Amenities</TH>
                  <TH>Status</TH>
                  <TH align="right">Rate</TH>
                  <TH><span className="sr-only">Actions</span></TH>
                </TR>
              </THead>
              <TBody>
                {categories.map((c) => (
                  <TR key={c.id} href={`/rooms/categories/${c.id}/edit`}>
                    <TD className="max-w-[280px] py-3">
                      <RowLink href={`/rooms/categories/${c.id}/edit`}>{c.name}</RowLink>
                      {c.description && <p className="mt-0.5 truncate text-[13px] text-text-tertiary">{c.description}</p>}
                    </TD>
                    <TD muted>{typeLabel(c.type)}</TD>
                    <TD muted className="num">{beds(c.capacity)}</TD>
                    <TD className="hidden lg:table-cell"><Amenities list={c.amenities ?? []} /></TD>
                    <TD><StatusBadge status={c.is_active ? 'active' : 'inactive'} /></TD>
                    <TD align="right">
                      <Money value={c.base_rate} className="font-medium" />
                      <span className="block text-[13px] text-text-tertiary">per {c.rate_unit}</span>
                    </TD>
                    <TD actions><DeleteCategoryButton id={c.id} name={c.name} /></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableCard>

          <ListGroup className="md:hidden">
            {categories.map((c) => (
              <ListRow
                key={c.id}
                href={`/rooms/categories/${c.id}/edit`}
                title={c.name}
                subtitle={`${beds(c.capacity)} · ${typeLabel(c.type)}${c.is_active ? '' : ' · Inactive'}`}
                trailing={<Money value={c.base_rate} />}
                meta={<span className="text-[13px] text-text-tertiary">per {c.rate_unit}</span>}
              />
            ))}
          </ListGroup>
        </>
      )}
    </>
  )
}
