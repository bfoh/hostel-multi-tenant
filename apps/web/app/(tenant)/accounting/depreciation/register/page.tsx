import type { Metadata } from 'next'
import Link from 'next/link'
import { Package } from 'lucide-react'

import { getAssetRegister } from '@/lib/data/asset-reports'
import { isHeldAsset } from '@/lib/data/assets'
import { formatDate } from '@/lib/format'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import { PageHeader } from '@/components/ui/page-header'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Card } from '@/components/ui/card'
import { Table, THead, TBody, TFoot, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Asset register' }

const sentence = (s: string | null | undefined) => (s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ') : '')

export default async function AssetRegisterPage() {
  const rows = await getAssetRegister()

  if (!rows) {
    return (
      <Card>
        <EmptyState icon={<Package />} title="The register isn’t available" description="Sign in to a property to see its assets." />
      </Card>
    )
  }

  // Totals cover assets still held; disposed and lost rows stay listed but don't count.
  const held       = rows.filter((r) => isHeldAsset(r.status))
  const totalCost  = held.reduce((s, r) => s + (r.purchase_price ?? 0), 0)
  const totalAccum = held.reduce((s, r) => s + r.accumulated_depreciation, 0)
  const totalNbv   = Math.max(0, totalCost - totalAccum)

  const csvRows = rows.map((r) => [
    r.qr_code,
    r.name,
    r.category,
    r.room ? `${r.room.block ?? ''} ${r.room.room_number}`.trim() : (r.location_note ?? ''),
    r.purchase_date ?? '',
    ((r.purchase_price ?? 0) / 100).toFixed(2),
    (r.salvage_value / 100).toFixed(2),
    r.useful_life_months?.toString() ?? '',
    r.method,
    (r.accumulated_depreciation / 100).toFixed(2),
    (r.netBookValue / 100).toFixed(2),
    r.status,
    r.condition,
  ])

  const location = (r: (typeof rows)[number]) =>
    r.room ? `${r.room.block ? `${r.room.block}, ` : ''}Room ${r.room.room_number}` : r.location_note || 'No location'

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        breadcrumbs={[{ label: 'Depreciation', href: '/accounting/depreciation' }, { label: 'Register' }]}
        title="Asset register"
        description="Everything the business owns, with what it cost and what it is worth in the books"
        actions={
          <>
            <Button asChild variant="secondary" size="sm">
              <Link href="/accounting/depreciation/schedule">Schedule</Link>
            </Button>
            {rows.length > 0 && (
              <ExportCsvButton
                filename={`asset-register-${new Date().toISOString().slice(0, 10)}`}
                headers={['QR code', 'Name', 'Category', 'Location', 'Purchase date', 'Cost (GHS)', 'Salvage (GHS)', 'Life (mo)', 'Method', 'Accum. dep. (GHS)', 'Net book (GHS)', 'Status', 'Condition']}
                rows={csvRows}
              />
            )}
          </>
        }
      />

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Package />}
            title="No assets recorded"
            description="Add beds, appliances and equipment to keep track of them and what they are worth."
            action={<Button asChild><Link href="/assets/new">Add asset</Link></Button>}
          />
        </Card>
      ) : (
        <>
          <StatStrip columns={3}>
            <Stat label="Cost" value={<Money value={totalCost} />} hint={`${held.length} asset${held.length === 1 ? '' : 's'} held`} />
            <Stat label="Written off" value={<Money value={totalAccum} />} />
            <Stat label="Book value" value={<Money value={totalNbv} />} />
          </StatStrip>

          <Card className="hidden overflow-hidden md:block">
            <Table caption="Asset register">
              <THead>
                <TR>
                  <TH>Asset</TH>
                  <TH>Bought</TH>
                  <TH align="right">Cost</TH>
                  <TH align="right">Written off</TH>
                  <TH align="right">Book value</TH>
                  <TH>Status</TH>
                </TR>
              </THead>
              <TBody>
                {rows.map((r) => (
                  <TR key={r.id} href={`/assets/${r.id}`}>
                    <TD className="min-w-[14rem]">
                      <RowLink href={`/assets/${r.id}`}>{r.name}</RowLink>
                      <span className="block text-[13px] text-text-secondary">{location(r)}</span>
                      <span className="block text-[13px] text-text-tertiary">
                        {sentence(r.category)} · {sentence(r.condition)} condition · <span className="ref-number">{r.qr_code}</span>
                      </span>
                    </TD>
                    <TD muted className="num whitespace-nowrap">{r.purchase_date ? formatDate(r.purchase_date) : '—'}</TD>
                    <TD align="right">{r.purchase_price ? <Money value={r.purchase_price} /> : '—'}</TD>
                    <TD align="right" muted>{r.accumulated_depreciation > 0 ? <Money value={r.accumulated_depreciation} /> : '—'}</TD>
                    <TD align="right" className="font-medium">{r.purchase_price ? <Money value={r.netBookValue} /> : '—'}</TD>
                    <TD className="whitespace-nowrap"><StatusBadge status={r.status} domain="asset" /></TD>
                  </TR>
                ))}
              </TBody>
              <TFoot>
                <TR>
                  <TD colSpan={2}>Totals (assets held)</TD>
                  <TD align="right"><Money value={totalCost} /></TD>
                  <TD align="right"><Money value={totalAccum} /></TD>
                  <TD align="right"><Money value={totalNbv} /></TD>
                  <TD />
                </TR>
              </TFoot>
            </Table>
          </Card>

          <div className="md:hidden">
            <ListGroup>
              {rows.map((r) => (
                <ListRow
                  key={r.id}
                  href={`/assets/${r.id}`}
                  title={r.name}
                  subtitle={location(r)}
                  trailing={r.purchase_price ? <Money value={r.netBookValue} /> : '—'}
                  meta={<StatusBadge status={r.status} domain="asset" />}
                />
              ))}
            </ListGroup>
          </div>
        </>
      )}
    </div>
  )
}
