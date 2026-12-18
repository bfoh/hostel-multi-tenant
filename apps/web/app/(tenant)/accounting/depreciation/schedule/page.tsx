import type { Metadata } from 'next'
import Link from 'next/link'
import { CalendarRange, ChevronDown } from 'lucide-react'

import { getDepreciationSchedule } from '@/lib/data/asset-reports'
import { formatDate } from '@/lib/format'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import { PageHeader } from '@/components/ui/page-header'
import { Money } from '@/components/ui/money'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { DescriptionList } from '@/components/ui/description-list'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Depreciation schedule' }

const sentence = (s: string | null | undefined) => (s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ') : '')

export default async function DepreciationSchedulePage() {
  const schedules = await getDepreciationSchedule(24)

  if (!schedules) {
    return (
      <Card>
        <EmptyState icon={<CalendarRange />} title="The schedule isn’t available" description="Sign in to a property to see its assets." />
      </Card>
    )
  }

  const csvRows: (string | number)[][] = []
  for (const s of schedules) {
    for (const line of s.schedule) {
      csvRows.push([
        s.name,
        s.method,
        line.monthLabel,
        (line.depreciation / 100).toFixed(2),
        (line.cumulative / 100).toFixed(2),
        (line.netBookValue / 100).toFixed(2),
      ])
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        breadcrumbs={[{ label: 'Depreciation', href: '/accounting/depreciation' }, { label: 'Schedule' }]}
        title="Depreciation schedule"
        description="What each asset will be written down by over the next 24 months, using its own settings"
        actions={
          <>
            <Button asChild variant="secondary" size="sm">
              <Link href="/accounting/depreciation/register">Register</Link>
            </Button>
            {schedules.length > 0 && (
              <ExportCsvButton
                filename="depreciation-schedule"
                headers={['Asset', 'Method', 'Month', 'Depreciation (GHS)', 'Cumulative (GHS)', 'Net book (GHS)']}
                rows={csvRows}
              />
            )}
          </>
        }
      />

      {schedules.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarRange />}
            title="Nothing to schedule yet"
            description="Set a useful life on at least one asset and its monthly write-down will be projected here."
            action={<Button asChild variant="secondary"><Link href="/accounting/depreciation">Set up depreciation</Link></Button>}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {schedules.map((s, i) => (
            <AssetCard key={s.id} schedule={s} defaultOpen={i === 0} />
          ))}
        </div>
      )}
    </div>
  )
}

function AssetCard({
  schedule,
  defaultOpen,
}: {
  schedule: NonNullable<Awaited<ReturnType<typeof getDepreciationSchedule>>>[number]
  defaultOpen?: boolean
}) {
  const method = schedule.method === 'declining_balance'
    ? `Declining balance ×${schedule.declining_factor.toFixed(1)}`
    : 'Straight line'
  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle as="h2">{schedule.name}</CardTitle>
        <CardDescription>
          {sentence(schedule.category)} · {method} · {schedule.monthsRemaining} month{schedule.monthsRemaining === 1 ? '' : 's'} left
          {schedule.fullyDepreciatedAt && <>, fully written off by {formatDate(schedule.fullyDepreciatedAt, 'month')}</>}
        </CardDescription>
      </CardHeader>
      <CardContent className="pb-4 sm:pb-5">
        <DescriptionList
          layout="grid"
          columns={2}
          className="sm:grid-cols-4"
          items={[
            { label: 'Cost', value: <Money value={schedule.purchase_price} /> },
            { label: 'Value at the end', value: <Money value={schedule.salvage_value} /> },
            { label: 'Written off so far', value: <Money value={schedule.accumulatedToDate} /> },
            { label: 'Book value today', value: <Money value={schedule.netBookToDate} className="font-medium" /> },
          ]}
        />
      </CardContent>

      {schedule.schedule.length === 0 ? (
        <p className="border-t border-border-muted px-4 py-3 text-[13px] text-text-tertiary sm:px-5">Fully written off. Nothing left to schedule.</p>
      ) : (
        <details className="group border-t border-border-muted" open={defaultOpen}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-medium text-text-secondary hover:bg-surface-raised sm:px-5 [&::-webkit-details-marker]:hidden">
            Month by month ({schedule.schedule.length})
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{schedule.name}: monthly schedule</caption>
            <thead>
              <tr className="border-y border-border">
                <th scope="col" className="h-9 bg-surface-raised px-4 text-left text-xs font-medium text-text-secondary sm:px-5">Month</th>
                <th scope="col" className="h-9 bg-surface-raised px-3 text-right text-xs font-medium text-text-secondary">Write-down</th>
                <th scope="col" className="hidden h-9 bg-surface-raised px-3 text-right text-xs font-medium text-text-secondary sm:table-cell">Written off</th>
                <th scope="col" className="h-9 bg-surface-raised px-4 text-right text-xs font-medium text-text-secondary sm:px-5">Book value</th>
              </tr>
            </thead>
            <tbody>
              {schedule.schedule.map((l) => (
                <tr key={l.monthIndex} className="border-b border-border-muted last:border-0">
                  <td className="px-4 py-2 text-text-secondary sm:px-5">{l.monthLabel.replace(/ (\d{2})$/, " 20$1")}</td>
                  <td className="num whitespace-nowrap px-3 py-2 text-right text-text-primary"><Money value={l.depreciation} /></td>
                  <td className="num hidden whitespace-nowrap px-3 py-2 text-right text-text-secondary sm:table-cell"><Money value={l.cumulative} /></td>
                  <td className="num whitespace-nowrap px-4 py-2 text-right text-text-primary sm:px-5"><Money value={l.netBookValue} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </Card>
  )
}
