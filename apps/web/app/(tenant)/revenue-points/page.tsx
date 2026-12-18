import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Store, Dumbbell, UtensilsCrossed, ShoppingCart, WashingMachine,
  Printer, Car, Trophy, SearchX, Users,
} from 'lucide-react'
import { getServerTenantId } from '@/lib/auth/tenant'
import { getRevenuePoints } from '@/lib/data/revenue-points'
import { formatNumber } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Money } from '@/components/ui/money'
import { EmptyState } from '@/components/ui/feedback'
import { SearchInput } from '@/components/ui/filter-bar'
import { Stat, StatStrip } from '@/components/ui/stat'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { notFound } from 'next/navigation'
import { AddRevenuePointForm } from './add-point-form'

export const metadata: Metadata = { title: 'Revenue points' }

const TYPE_ICON: Record<string, typeof Store> = {
  gym:        Dumbbell,
  sports:     Trophy,
  cafeteria:  UtensilsCrossed,
  restaurant: UtensilsCrossed,
  mini_mart:  ShoppingCart,
  laundry:    WashingMachine,
  printing:   Printer,
  parking:    Car,
  other:      Store,
}

const TYPE_LABEL: Record<string, string> = {
  gym:        'Gym',
  sports:     'Sports centre',
  cafeteria:  'Cafeteria',
  restaurant: 'Restaurant',
  mini_mart:  'Mini-mart',
  laundry:    'Laundry',
  printing:   'Printing',
  parking:    'Parking',
  other:      'Other',
}

export default async function RevenuePointsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const tenantId = await getServerTenantId()
  if (!tenantId) notFound()

  const { q = '' } = await searchParams
  const points = await getRevenuePoints(tenantId)
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const visiblePoints = points.filter((point) => {
    const haystack = [point.name, point.type, point.description].filter(Boolean).join(' ').toLowerCase()
    return terms.every(term => haystack.includes(term))
  })

  const todayTotal = points.reduce((s, p) => s + p.todaySales, 0)
  const monthTotal = points.reduce((s, p) => s + p.monthSales, 0)
  const todayCount = points.reduce((s, p) => s + p.todayCount, 0)

  const top = [...points].sort((a, b) => b.monthSales - a.monthSales)[0]

  return (
    <div>
      <PageHeader
        title="Revenue points"
        description="Money taken outside rooms: the gym, café, shop, laundry and more."
        actions={
          <>
            <Button variant="secondary" leadingIcon={<Users />} asChild>
              <Link href="/visitors">Walk-in visitors</Link>
            </Button>
            <AddRevenuePointForm />
          </>
        }
      />

      <StatStrip columns={4} className="mb-6">
        <Stat
          label="Active points"
          value={formatNumber(points.filter(p => p.is_active).length)}
          hint={points.some(p => !p.is_active) ? `${formatNumber(points.filter(p => !p.is_active).length)} inactive` : 'All taking payments'}
        />
        <Stat label="Sales today" value={<Money value={todayTotal} />} hint={`${todayCount} ${todayCount === 1 ? 'sale' : 'sales'}`} />
        <Stat label="This month" value={<Money value={monthTotal} />} hint="Across all points" />
        <Stat
          label="Top this month"
          value={top && top.monthSales > 0 ? <span className="text-xl">{top.name}</span> : '—'}
          hint={top && top.monthSales > 0 ? <Money value={top.monthSales} /> : 'No sales yet'}
        />
      </StatStrip>

      <form action="/revenue-points" role="search" className="mb-4 w-full lg:max-w-sm">
        <SearchInput name="q" defaultValue={q} placeholder="Search revenue points" aria-label="Search revenue points" />
      </form>

      {visiblePoints.length > 0 ? (
        <>
          <TableCard className="hidden md:block">
            <Table caption="Revenue points">
              <THead>
                <TR>
                  <TH>Point</TH>
                  <TH align="right">Takings today</TH>
                  <TH align="right">Sales today</TH>
                  <TH align="right">This month</TH>
                </TR>
              </THead>
              <TBody>
                {visiblePoints.map((point) => {
                  const Icon = TYPE_ICON[point.type] ?? Store
                  return (
                    <TR key={point.id} href={`/revenue-points/${point.id}`}>
                      <TD>
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-surface-sunken text-text-secondary">
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <Link href={`/revenue-points/${point.id}`} className="truncate font-medium text-text-primary hover:underline underline-offset-4 focus-visible:outline-offset-[-2px]">
                                {point.name}
                              </Link>
                              {!point.is_active && <Badge tone="neutral" dot>Inactive</Badge>}
                            </div>
                            <span className="block text-[13px] text-text-tertiary">{TYPE_LABEL[point.type] ?? point.type}</span>
                          </div>
                        </div>
                      </TD>
                      <TD align="right"><Money value={point.todaySales} /></TD>
                      <TD align="right" muted>{formatNumber(point.todayCount)}</TD>
                      <TD align="right"><Money value={point.monthSales} /></TD>
                    </TR>
                  )
                })}
              </TBody>
            </Table>
          </TableCard>

          <ListGroup inset className="md:hidden">
            {visiblePoints.map((point) => {
              const Icon = TYPE_ICON[point.type] ?? Store
              return (
                <ListRow
                  key={point.id}
                  href={`/revenue-points/${point.id}`}
                  leading={
                    <span className="flex size-10 items-center justify-center rounded-md bg-surface-sunken text-text-secondary">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                  }
                  title={point.name}
                  subtitle={`${TYPE_LABEL[point.type] ?? point.type} · ${formatNumber(point.todayCount)} ${point.todayCount === 1 ? 'sale' : 'sales'} today`}
                  trailing={<Money value={point.todaySales} />}
                  meta={!point.is_active ? <Badge tone="neutral" dot>Inactive</Badge> : undefined}
                />
              )
            })}
          </ListGroup>
        </>
      ) : (
        <Card>
          {terms.length > 0 ? (
            <EmptyState
              icon={<SearchX />}
              title="No revenue points match your search"
              description="Try another name or type."
              action={<Button variant="secondary" asChild><Link href="/revenue-points">Clear search</Link></Button>}
            />
          ) : (
            <EmptyState
              icon={<Store />}
              title="No revenue points yet"
              description="Add the gym, café, shop or laundry to record their sales alongside your rooms."
              action={<AddRevenuePointForm />}
            />
          )}
        </Card>
      )}
    </div>
  )
}
