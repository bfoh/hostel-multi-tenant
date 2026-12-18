import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Download, Pencil, Printer } from 'lucide-react'

import { getAssets } from '@/lib/data/assets'
import { formatDate } from '@/lib/format'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Alert } from '@/components/ui/feedback'
import { DescriptionList } from '@/components/ui/description-list'
import { Condition, categoryLabel } from '@/components/assets/asset-format'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const assets = await getAssets()
  const asset = assets.find((a) => a.id === id)
  return { title: asset ? asset.name : 'Asset not found' }
}

export default async function AssetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const assets = await getAssets()
  const asset = assets.find((a) => a.id === id)

  if (!asset) notFound()

  const warrantyExpired = asset.warranty_expiry
    ? new Date(asset.warranty_expiry) < new Date()
    : false
  const location = asset.room
    ? `Room ${asset.room.room_number}${asset.room.block ? ` (${asset.room.block})` : ''}`
    : null
  const makeModel = [asset.brand, asset.model].filter(Boolean).join(' ')
  const hasPurchase = asset.purchase_price != null || !!asset.purchase_date || !!asset.supplier || !!asset.warranty_expiry
  const qrSrc = (size: number) => `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(asset.qr_code)}`

  return (
    <div>
      <PageHeader
        title={asset.name}
        description={[makeModel, categoryLabel(asset.category)].filter(Boolean).join(' · ')}
        breadcrumbs={[{ label: 'Assets', href: '/assets' }, { label: asset.name }]}
        meta={
          <>
            <StatusBadge status={asset.status} domain="asset" />
            <Condition value={asset.condition} />
          </>
        }
        actions={
          <Button asChild variant="secondary" leadingIcon={<Pencil />}>
            <Link href={`/assets/${id}/edit`}>Edit</Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-3 empty:hidden mb-6">
        {asset.status === 'maintenance' && (
          <Alert tone="warning" title="In repair">Mark it as in use again from Edit once it is fixed.</Alert>
        )}
        {asset.status === 'lost' && (
          <Alert tone="danger" title="Reported lost">If it turns up, change its status back from Edit.</Alert>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader><CardTitle as="h2">Details</CardTitle></CardHeader>
            <CardContent>
              {asset.description && <p className="mb-4 text-sm text-text-secondary">{asset.description}</p>}
              <DescriptionList
                layout="grid"
                items={[
                  { label: 'Category', value: categoryLabel(asset.category) },
                  { label: 'Condition', value: <Condition value={asset.condition} /> },
                  { label: 'Brand', value: asset.brand ?? 'Not added' },
                  { label: 'Model', value: asset.model ?? 'Not added' },
                  { label: 'Serial number', value: asset.serial_number ? <span className="ref-number">{asset.serial_number}</span> : 'Not added' },
                  { label: 'Location', value: location ?? asset.location_note ?? 'Not in a room' },
                  ...(location && asset.location_note ? [{ label: 'Spot', value: asset.location_note }] : []),
                  ...(asset.notes ? [{ label: 'Notes', value: asset.notes, full: true }] : []),
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle as="h2">Purchase</CardTitle></CardHeader>
            <CardContent>
              {!hasPurchase ? (
                <p className="text-sm text-text-secondary">
                  Nothing added yet. <Link href={`/assets/${id}/edit`} className="font-medium text-brand-text underline-offset-4 hover:underline">Add the price and date</Link> to keep your register complete.
                </p>
              ) : (
                <DescriptionList
                  layout="grid"
                  items={[
                    { label: 'Price paid', value: asset.purchase_price != null ? <Money value={asset.purchase_price} className="font-medium" /> : 'Not added' },
                    { label: 'Bought on', value: asset.purchase_date ? formatDate(asset.purchase_date) : 'Not added' },
                    { label: 'Supplier', value: asset.supplier ?? 'Not added' },
                    {
                      label: 'Warranty',
                      value: asset.warranty_expiry
                        ? (warrantyExpired
                            ? <span className="text-text-secondary">Ended {formatDate(asset.warranty_expiry)}</span>
                            : <span>Until {formatDate(asset.warranty_expiry)}</span>)
                        : 'Not added',
                    },
                  ]}
                />
              )}
            </CardContent>
          </Card>

          <p className="text-[13px] text-text-tertiary">
            Added {formatDate(asset.created_at)} · Last changed {formatDate(asset.updated_at)}
          </p>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
          <Card>
            <CardHeader><CardTitle as="h2">QR label</CardTitle></CardHeader>
            <CardContent className="flex flex-col items-center gap-3">
              <div className="rounded-lg border border-border bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrSrc(160)} alt={`QR code for ${asset.name}`} width={160} height={160} className="block" />
              </div>
              <p className="ref-number text-sm text-text-secondary">{asset.qr_code}</p>
              <p className="text-center text-[13px] text-text-tertiary">Stick it on the item. Scanning it opens this record.</p>
              <div className="grid w-full gap-2">
                <Button asChild block leadingIcon={<Printer />}>
                  <Link href={`/assets/qr/${asset.qr_code}`}>Print label</Link>
                </Button>
                <Button asChild block variant="secondary" leadingIcon={<Download />}>
                  <a href={`${qrSrc(300)}&format=png`} target="_blank" rel="noopener noreferrer">Download QR image</a>
                </Button>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  )
}
