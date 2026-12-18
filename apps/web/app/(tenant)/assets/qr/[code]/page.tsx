import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Pencil } from 'lucide-react'
import { getAssetByQr } from '@/lib/data/assets'
import { formatDate } from '@/lib/format'
import { PrintButton } from '@/components/assets/print-button'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DescriptionList } from '@/components/ui/description-list'
import { Condition, categoryLabel } from '@/components/assets/asset-format'

export const metadata: Metadata = { title: 'Asset label' }

export default async function AssetQrPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const asset = await getAssetByQr(code)
  if (!asset) notFound()

  const makeModel = [asset.brand, asset.model].filter(Boolean).join(' ')
  const location = asset.room
    ? `Room ${asset.room.room_number}${asset.room.block ? ` · ${asset.room.block}` : ''}`
    : asset.location_note
  const details = [
    { label: 'Category', value: categoryLabel(asset.category) },
    { label: 'Condition', value: <Condition value={asset.condition} /> },
    ...(location ? [{ label: 'Location', value: location }] : []),
    ...(asset.serial_number ? [{ label: 'Serial number', value: <span className="ref-number">{asset.serial_number}</span> }] : []),
    ...(asset.purchase_price ? [{ label: 'Price paid', value: <Money value={asset.purchase_price} /> }] : []),
    ...(asset.purchase_date ? [{ label: 'Bought on', value: formatDate(asset.purchase_date) }] : []),
    ...(asset.supplier ? [{ label: 'Supplier', value: asset.supplier }] : []),
    ...(asset.warranty_expiry ? [{ label: 'Warranty ends', value: formatDate(asset.warranty_expiry) }] : []),
    ...(asset.description ? [{ label: 'Description', value: asset.description, full: true }] : []),
    ...(asset.notes ? [{ label: 'Notes', value: asset.notes, full: true }] : []),
  ]

  return (
    <div className="max-w-form">
      <div className="print:hidden">
        <PageHeader
          title={asset.name}
          description={makeModel || categoryLabel(asset.category)}
          breadcrumbs={[{ label: 'Assets', href: '/assets' }, { label: asset.name, href: `/assets/${asset.id}` }, { label: 'Label' }]}
          meta={<StatusBadge status={asset.status} domain="asset" />}
          actions={
            <>
              <Button asChild variant="secondary" leadingIcon={<Pencil />}>
                <Link href={`/assets/${asset.id}/edit`}>Edit</Link>
              </Button>
              <PrintButton variant="primary" />
            </>
          }
        />
      </div>

      {/* The label: the only thing that prints */}
      <section aria-label="Printable label" className="mb-6 rounded-lg border border-dashed border-border-strong bg-surface p-5 print:border-solid print:border-black">
        <div className="flex items-center justify-between gap-5">
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold text-text-primary">{asset.name}</p>
            {makeModel && <p className="truncate text-sm text-text-secondary">{makeModel}</p>}
            <p className="ref-number mt-2 text-sm font-medium text-text-primary">{asset.qr_code}</p>
          </div>
          <div className="shrink-0 rounded-md border border-border bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(asset.qr_code)}`}
              alt={`QR code ${asset.qr_code}`}
              width={96}
              height={96}
              className="block size-24"
            />
          </div>
        </div>
      </section>

      <Card className="print:hidden">
        <CardHeader><CardTitle as="h2">Details</CardTitle></CardHeader>
        <CardContent>
          <DescriptionList layout="grid" items={details} />
        </CardContent>
      </Card>
    </div>
  )
}
