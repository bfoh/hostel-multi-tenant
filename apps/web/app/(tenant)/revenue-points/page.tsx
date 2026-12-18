import type { Metadata } from 'next'
import Link from 'next/link'
import { SearchX, Store, Users } from 'lucide-react'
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

const typeLabel = (t: string) => TYPE_LABEL[t] ?? (t ? t.charAt(0).toUpperCase() + t.slice(1).replace(/_/g, ' ') : 'Other')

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
              <Link href="/visitors">Walk-in customers</Link>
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
                  <TH>Type</TH>
                  <TH align="right">Takings today</TH>
                  <TH align="right">Sales today</TH>
                  <TH align="right">This month</TH>
                </TR>
              </THead>
              <TBody>
                {visiblePoints.map((point) => {
                  return (
                    <TR key={point.id} href={`/revenue-points/${point.id}`}>
                      <TD>
                        <div className="flex items-center gap-2">
                          <Link href={`/revenue-points/${point.id}`} className="truncate font-medium text-text-primary hover:underline underline-offset-4 focus-visible:outline-offset-[-2px]">
                            {point.name}
                          </Link>
                          {!point.is_active && <Badge tone="neutral" dot>Inactive</Badge>}
                        </div>
                      </TD>
                      <TD muted>{typeLabel(point.type)}</TD>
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
              const type = typeLabel(point.type)
              return (
                <ListRow
                  key={point.id}
                  href={`/revenue-points/${point.id}`}
                  title={point.name}
                  subtitle={[
                    type.toLowerCase() !== String(point.name).trim().toLowerCase() ? type : null,
                    `${formatNumber(point.todayCount)} ${point.todayCount === 1 ? 'sale' : 'sales'} today`,
                  ].filter(Boolean).join(' · ')}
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
