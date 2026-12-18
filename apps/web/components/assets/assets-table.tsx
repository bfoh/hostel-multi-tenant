'use client'

import Link from 'next/link'
import { MoreHorizontal, Pencil, QrCode, Eye } from 'lucide-react'

import { useBulkSelect, BulkActionBar } from '@/components/ui/bulk-select'
import { Money } from '@/components/ui/money'
import { StatusBadge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { IconButton } from '@/components/ui/button'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Condition, categoryLabel } from './asset-format'

export interface AssetRow {
  id:             string
  name:           string
  brand:          string | null
  model:          string | null
  category:       string
  condition:      string
  status:         string
  locationLabel:  string
  purchase_price: number | null
  qr_code:        string
}

function RowMenu({ asset }: { asset: AssetRow }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={`Actions for ${asset.name}`} icon={<MoreHorizontal />} variant="ghost" size="sm" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild icon={<Eye />}><Link href={`/assets/${asset.id}`}>View details</Link></DropdownMenuItem>
        <DropdownMenuItem asChild icon={<Pencil />}><Link href={`/assets/${asset.id}/edit`}>Edit</Link></DropdownMenuItem>
        <DropdownMenuItem asChild icon={<QrCode />}><Link href={`/assets/qr/${asset.qr_code}`}>QR label</Link></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AssetsTable({ assets, total, footer }: { assets: AssetRow[]; total: number; footer?: React.ReactNode }) {
  const bulk = useBulkSelect(assets.map((a) => a.id))
  const sub = (a: AssetRow) => [a.brand, a.model].filter(Boolean).join(' ')

  return (
    <TableCard
      toolbar={
        <div className="flex w-full items-center justify-between gap-3">
          <span className="text-sm text-text-secondary">{total} asset{total === 1 ? '' : 's'}</span>
          <BulkActionBar bulk={bulk} resource="assets" itemNoun="asset" />
        </div>
      }
      footer={footer}
    >
      <div className="hidden md:block">
        <Table caption="Assets">
          <THead>
            <TR>
              {bulk.selectMode && (
                <TH className="w-10">
                  <Checkbox checked={bulk.allSelected} onCheckedChange={bulk.toggleAll} aria-label="Select all assets" />
                </TH>
              )}
              <TH>Asset</TH>
              <TH className="hidden lg:table-cell">Category</TH>
              <TH>Condition</TH>
              <TH>Status</TH>
              <TH align="right">Value</TH>
              <TH><span className="sr-only">Actions</span></TH>
            </TR>
          </THead>
          <TBody>
            {assets.map((asset) => (
              <TR key={asset.id} href={bulk.selectMode ? undefined : `/assets/${asset.id}`} selected={bulk.isSelected(asset.id)}>
                {bulk.selectMode && (
                  <TD>
                    <Checkbox checked={bulk.isSelected(asset.id)} onCheckedChange={() => bulk.toggle(asset.id)} aria-label={`Select ${asset.name}`} />
                  </TD>
                )}
                <TD className="min-w-0">
                  <RowLink href={`/assets/${asset.id}`}>{asset.name}</RowLink>
                  <p className="text-xs text-text-tertiary">{[sub(asset), asset.locationLabel].filter(Boolean).join(' · ')}</p>
                </TD>
                <TD muted className="hidden lg:table-cell">{categoryLabel(asset.category)}</TD>
                <TD><Condition value={asset.condition} /></TD>
                <TD className="whitespace-nowrap"><StatusBadge status={asset.status} domain="asset" /></TD>
                <TD align="right" numeric className="whitespace-nowrap">
                  {asset.purchase_price ? <Money value={asset.purchase_price} /> : <span className="text-text-tertiary">—</span>}
                </TD>
                <TD actions><RowMenu asset={asset} /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>

      <ul role="list" className="divide-y divide-border-muted md:hidden">
        {assets.map((asset) => (
          <li key={asset.id} className="flex items-center gap-3 px-4 py-3">
            {bulk.selectMode && (
              <Checkbox checked={bulk.isSelected(asset.id)} onCheckedChange={() => bulk.toggle(asset.id)} aria-label={`Select ${asset.name}`} />
            )}
            <Link href={`/assets/${asset.id}`} className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[15px] font-medium text-text-primary">{asset.name}</span>
                {asset.purchase_price ? <Money value={asset.purchase_price} className="shrink-0 text-sm text-text-secondary" /> : null}
              </span>
              <span className="mt-0.5 block truncate text-[13px] text-text-tertiary">
                {categoryLabel(asset.category)} · {asset.locationLabel}
              </span>
              <span className="mt-1.5 flex items-center gap-2">
                <StatusBadge status={asset.status} domain="asset" size="sm" />
                <span className="text-[13px] text-text-tertiary">Condition: <Condition value={asset.condition} /></span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </TableCard>
  )
}
