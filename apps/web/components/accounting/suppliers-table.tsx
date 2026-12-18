'use client'

import Link from 'next/link'
import { Plus, Truck } from 'lucide-react'

import { useBulkSelect, BulkActionBar } from '@/components/ui/bulk-select'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import type { Supplier } from '@/lib/data/suppliers'

export function SuppliersTable({ suppliers }: { suppliers: Supplier[] }) {
  const bulk = useBulkSelect(suppliers.map((s) => s.id))

  if (suppliers.length === 0) {
    return (
      <TableCard>
        <EmptyState
          icon={<Truck />}
          title="No suppliers yet"
          description="Add the businesses you buy from so their bills, tax number and terms are ready when you record a bill."
          action={<Button asChild leadingIcon={<Plus />}><Link href="/accounting/suppliers/new">New supplier</Link></Button>}
        />
      </TableCard>
    )
  }

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <BulkActionBar bulk={bulk} resource="suppliers" itemNoun="supplier" />
      </div>

      <TableCard>
        <div className="hidden md:block">
          <Table caption="Suppliers">
            <THead>
              <TR>
                {bulk.selectMode && (
                  <TH className="w-10">
                    <Checkbox aria-label="Select all" checked={bulk.allSelected} onCheckedChange={() => bulk.toggleAll()} />
                  </TH>
                )}
                <TH>Supplier</TH>
                <TH>Contact</TH>
                <TH className="w-[130px]">Tax number</TH>
                <TH align="right" className="w-[96px]">Terms</TH>
                <TH align="right" className="w-[150px]">You owe</TH>
              </TR>
            </THead>
            <TBody>
              {suppliers.map((s) => {
                const href = `/accounting/suppliers/${s.id}`
                return (
                  <TR key={s.id} href={bulk.selectMode ? undefined : href} selected={bulk.selectMode && bulk.isSelected(s.id)}>
                    {bulk.selectMode && (
                      <TD>
                        <Checkbox aria-label={`Select ${s.name}`} checked={bulk.isSelected(s.id)} onCheckedChange={() => bulk.toggle(s.id)} />
                      </TD>
                    )}
                    <TD>
                      <div className="flex flex-wrap items-center gap-2">
                        <RowLink href={href}>{s.name}</RowLink>
                        {!s.is_active && <Badge>Inactive</Badge>}
                        {s.default_currency !== 'GHS' && <Badge tone="info">{s.default_currency}</Badge>}
                      </div>
                    </TD>
                    <TD>
                      {s.contact_name || s.phone || s.email ? (
                        <>
                          {s.contact_name && <p className="text-text-primary">{s.contact_name}</p>}
                          {s.phone && <p className={s.contact_name ? 'num whitespace-nowrap text-[13px] text-text-tertiary' : 'num whitespace-nowrap text-text-primary'}>{s.phone}</p>}
                          {s.email && <p className="break-all text-[13px] text-text-tertiary">{s.email}</p>}
                        </>
                      ) : (
                        <span className="text-text-placeholder">—</span>
                      )}
                    </TD>
                    <TD muted className="font-mono text-xs">{s.tin ?? '—'}</TD>
                    <TD align="right" muted>{s.payment_terms_days ? `${s.payment_terms_days} days` : 'On receipt'}</TD>
                    <TD align="right">
                      {(s.openBalance ?? 0) > 0 ? (
                        <>
                          <Money value={s.openBalance ?? 0} className="font-medium" />
                          <p className="text-[13px] text-text-tertiary">{s.openCount} open {s.openCount === 1 ? 'bill' : 'bills'}</p>
                        </>
                      ) : (
                        <span className="text-text-placeholder">—</span>
                      )}
                    </TD>
                  </TR>
                )
              })}
            </TBody>
          </Table>
        </div>

        <ul className="divide-y divide-border-muted md:hidden">
          {suppliers.map((s) => {
            const body = (
              <>
                {bulk.selectMode && (
                  <Checkbox aria-label={`Select ${s.name}`} checked={bulk.isSelected(s.id)} onCheckedChange={() => bulk.toggle(s.id)} />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium leading-5 text-text-primary">{s.name}</span>
                  {s.contact_name || s.phone ? (
                    <>
                      {s.contact_name && <span className="mt-0.5 block text-[13px] leading-[18px] text-text-secondary">{s.contact_name}</span>}
                      {s.phone && <span className="num block whitespace-nowrap text-[13px] leading-[18px] text-text-tertiary">{s.phone}</span>}
                    </>
                  ) : (
                    <span className="mt-0.5 block text-[13px] text-text-tertiary">{s.is_active ? 'No contact saved' : 'Inactive'}</span>
                  )}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-0.5 text-right">
                  {(s.openBalance ?? 0) > 0 ? (
                    <>
                      <Money value={s.openBalance ?? 0} className="text-sm font-medium text-text-primary" />
                      <span className="text-[13px] text-text-tertiary">{s.openCount} open</span>
                    </>
                  ) : (
                    <span className="text-[13px] text-text-tertiary">Nothing owed</span>
                  )}
                </span>
              </>
            )
            return (
              <li key={s.id}>
                {bulk.selectMode ? (
                  <div className="flex min-h-16 items-center gap-3 px-4 py-2.5">{body}</div>
                ) : (
                  <Link href={`/accounting/suppliers/${s.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2.5 hover:bg-surface-raised">
                    {body}
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      </TableCard>
    </div>
  )
}
