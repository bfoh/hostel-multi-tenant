'use client'

import { useBulkSelect, BulkActionBar } from '@/components/ui/bulk-select'
import { Checkbox } from '@/components/ui/checkbox'
import { StatusBadge } from '@/components/ui/badge'
import { RowLink, TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { formatDate } from '@/lib/format'

export interface LfRow {
  id:             string
  description:    string
  category:       string
  found_date:     string
  found_location: string | null
  status:         string
  occupantName:   string | null
}

const category = (c: string | null | undefined) => (c ? c.charAt(0).toUpperCase() + c.slice(1).replace(/_/g, ' ') : '—')

export function LostFoundTable({ items }: { items: LfRow[] }) {
  const bulk = useBulkSelect(items.map((i) => i.id))

  return (
    <>
      <TableCard
        className="hidden md:block"
        toolbar={
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-text-tertiary">
              <span className="num">{items.length}</span> {items.length === 1 ? 'item' : 'items'} on this page
            </p>
            <BulkActionBar bulk={bulk} resource="lost_found" itemNoun="item" />
          </div>
        }
      >
        <Table caption="Lost and found items">
          <THead>
            <TR>
              {bulk.selectMode && (
                <TH className="w-10">
                  <Checkbox
                    checked={bulk.allSelected}
                    onCheckedChange={() => bulk.toggleAll()}
                    aria-label="Select all items"
                  />
                </TH>
              )}
              <TH>Item</TH>
              <TH>Category</TH>
              <TH>Found</TH>
              <TH>Where</TH>
              <TH>Status</TH>
            </TR>
          </THead>
          <TBody>
            {items.map((item) => (
              <TR key={item.id} href={bulk.selectMode ? undefined : `/lost-found/${item.id}`} selected={bulk.isSelected(item.id)}>
                {bulk.selectMode && (
                  <TD>
                    <Checkbox
                      checked={bulk.isSelected(item.id)}
                      onCheckedChange={() => bulk.toggle(item.id)}
                      aria-label={`Select ${item.description}`}
                    />
                  </TD>
                )}
                <TD className="max-w-[28rem]">
                  <RowLink href={`/lost-found/${item.id}`} className="line-clamp-1">{item.description}</RowLink>
                  {item.occupantName && <span className="block text-[13px] text-text-tertiary">Belongs to {item.occupantName}</span>}
                </TD>
                <TD muted>{category(item.category)}</TD>
                <TD muted className="whitespace-nowrap">{item.found_date ? formatDate(item.found_date) : '—'}</TD>
                <TD muted>{item.found_location ?? '—'}</TD>
                <TD><StatusBadge status={item.status} /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </TableCard>

      <ListGroup inset className="md:hidden">
        {items.map((item) => (
          <ListRow
            key={item.id}
            href={`/lost-found/${item.id}`}
            title={item.description}
            subtitle={[category(item.category), item.found_location, item.found_date ? formatDate(item.found_date) : null].filter(Boolean).join(' · ')}
            meta={<StatusBadge status={item.status} />}
          />
        ))}
      </ListGroup>
    </>
  )
}
