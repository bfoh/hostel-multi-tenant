import type { Metadata } from 'next'
import Link from 'next/link'
import { Package, Plus } from 'lucide-react'

import { getAssetsPage, getAssetSummary } from '@/lib/data/assets'
import { AssetsTable, type AssetRow } from '@/components/assets/assets-table'
import { categoryLabel } from '@/components/assets/asset-format'
import { ListPagination } from '@/components/ui/list-pagination'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { NativeSelect } from '@/components/ui/input'
import { SearchInput } from '@/components/ui/filter-bar'
import { EmptyState } from '@/components/ui/feedback'
import { TableCard } from '@/components/ui/table'

export const metadata: Metadata = { title: 'Assets' }

const CATEGORIES = ['all', 'furniture', 'appliance', 'electronics', 'fixture', 'vehicle', 'other', 'general']

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; category?: string; q?: string; page?: string }>
}) {
  const { status = 'all', category = 'all', q, page: pageParam } = await searchParams

  const [result, summary] = await Promise.all([
    getAssetsPage({ status, category, search: q, page: Number.parseInt(pageParam ?? '1', 10) }),
    getAssetSummary(),
  ])
  const { rows: assets, total, page, pageSize } = result

  const filtered = status !== 'all' || category !== 'all' || !!q

  return (
    <div>
      <PageHeader
        title="Assets"
        description="Furniture, appliances and equipment, each with its own QR label."
        actions={<Button asChild leadingIcon={<Plus />}><Link href="/assets/new">Add asset</Link></Button>}
      />

      <StatStrip columns={4} className="mb-6">
        <Stat label="All assets" value={summary.total} />
        <Stat label="In use" value={summary.active} href={status === 'active' ? undefined : '/assets?status=active'} />
        <Stat label="In repair" value={summary.maintenance} tone={summary.maintenance > 0 ? 'warning' : undefined} href={summary.maintenance > 0 ? '/assets?status=maintenance' : undefined} />
        <Stat label="Value when bought" value={<Money value={summary.totalValue} />} hint="Not counting disposed or lost items" />
      </StatStrip>

      <form method="GET" className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="min-w-0 sm:w-72">
          <SearchInput name="q" defaultValue={q} placeholder="Search by name, brand or model" aria-label="Search assets" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <NativeSelect name="status" defaultValue={status} aria-label="Status" className="sm:w-40">
            <option value="all">All statuses</option>
            <option value="active">In use</option>
            <option value="maintenance">In repair</option>
            <option value="disposed">Disposed</option>
            <option value="lost">Lost</option>
          </NativeSelect>
          <NativeSelect name="category" defaultValue={category} aria-label="Category" className="sm:w-44">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c === 'all' ? 'All categories' : categoryLabel(c)}</option>)}
          </NativeSelect>
        </div>
        <div className="flex gap-2">
          <Button type="submit" variant="secondary">Apply</Button>
          {filtered && <Button asChild variant="ghost"><Link href="/assets">Clear</Link></Button>}
        </div>
      </form>

      {assets.length === 0 ? (
        <TableCard>
          {filtered ? (
            <EmptyState
              icon={<Package />}
              title="No assets match"
              description="Try a different search, status or category."
              action={<Button asChild variant="secondary"><Link href="/assets">Clear filters</Link></Button>}
            />
          ) : (
            <EmptyState
              icon={<Package />}
              title="No assets yet"
              description="Add beds, fridges, fans and other property to know where everything is and what it cost."
              action={<Button asChild leadingIcon={<Plus />}><Link href="/assets/new">Add your first asset</Link></Button>}
            />
          )}
        </TableCard>
      ) : (
        <AssetsTable
          total={total}
          assets={assets.map((asset: any): AssetRow => ({
            id:             asset.id,
            name:           asset.name,
            brand:          asset.brand ?? null,
            model:          asset.model ?? null,
            category:       asset.category,
            condition:      asset.condition,
            status:         asset.status,
            locationLabel:  asset.room
              ? `Room ${asset.room.room_number}${asset.room.block ? ` · ${asset.room.block}` : ''}`
              : (asset.location_note ?? 'No location'),
            purchase_price: asset.purchase_price ?? null,
            qr_code:        asset.qr_code,
          }))}
          footer={
            <ListPagination
              bare
              pathname="/assets"
              page={page}
              pageSize={pageSize}
              total={total}
              params={{ status: status === 'all' ? undefined : status, category: category === 'all' ? undefined : category, q }}
            />
          }
        />
      )}
    </div>
  )
}
