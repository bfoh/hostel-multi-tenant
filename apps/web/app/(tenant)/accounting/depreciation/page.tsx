import type { Metadata } from 'next'
import Link from 'next/link'
import { BookOpen, CalendarRange, History, Calculator } from 'lucide-react'

import { getDepreciationOverview } from '@/lib/data/depreciation'
import { formatDate } from '@/lib/format'
import { DepreciationActions } from '@/components/accounting/depreciation-actions'
import { AssetDepreciationTable } from '@/components/accounting/asset-depreciation-table'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Depreciation' }

export default async function DepreciationPage() {
  const overview = await getDepreciationOverview()

  if (!overview) {
    return (
      <Card>
        <EmptyState icon={<Calculator />} title="Depreciation isn’t available" description="Sign in to a property to see its assets." />
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        title="Depreciation"
        description="Spread the cost of furniture and equipment over the years you use them. Each month’s amount is posted to the journal."
        actions={
          <>
            <Button asChild variant="secondary" size="sm" leadingIcon={<CalendarRange />}>
              <Link href="/accounting/depreciation/schedule">Schedule</Link>
            </Button>
            <Button asChild variant="secondary" size="sm" leadingIcon={<BookOpen />}>
              <Link href="/accounting/depreciation/register">Register</Link>
            </Button>
          </>
        }
      />

      <StatStrip columns={4}>
        <Stat label="Cost of assets" value={<Money value={overview.totalCost} />} hint={`${overview.activeAssetCount} in use`} />
        <Stat label="Written off so far" value={<Money value={overview.totalAccumulated} />} />
        <Stat label="Book value" value={<Money value={overview.totalNetBookValue} />} hint="Cost minus written off" />
        <Stat
          label="This month"
          value={<Money value={overview.thisMonthEstimate} />}
          hint={`${overview.configuredAssetCount} set up${overview.unconfiguredAssetCount > 0 ? `, ${overview.unconfiguredAssetCount} not` : ''}`}
          tone={overview.unconfiguredAssetCount > 0 ? 'warning' : 'default'}
        />
      </StatStrip>

      <DepreciationActions
        nextPeriod={overview.nextEligiblePeriod}
        thisMonthEstimate={overview.thisMonthEstimate}
        configuredCount={overview.configuredAssetCount}
        unconfiguredCount={overview.unconfiguredAssetCount}
      />

      <section aria-labelledby="dep-assets" className="flex flex-col gap-1">
        <SectionHeader
          title={<span id="dep-assets">Assets</span>}
          description="Set how long each asset lasts and what it will be worth at the end"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/assets">Manage assets</Link>
            </Button>
          }
        />
        <AssetDepreciationTable assets={overview.assets} />
      </section>

      <section aria-labelledby="dep-runs" className="flex flex-col gap-1">
        <SectionHeader title={<span id="dep-runs">Posted months</span>} />
        {overview.recentRuns.length === 0 ? (
          <Card>
            <EmptyState size="sm" icon={<History />} title="Nothing posted yet" description="Each month you post shows here." />
          </Card>
        ) : (
          <ListGroup>
            {overview.recentRuns.map((r) => (
              <ListRow
                key={r.id}
                title={formatDate(new Date(Date.UTC(r.period_year, r.period_month - 1, 1)), 'month')}
                subtitle={`${r.asset_count} asset${r.asset_count === 1 ? '' : 's'} · posted ${formatDate(r.posted_at)}`}
                trailing={<Money value={r.total_amount} />}
              />
            ))}
          </ListGroup>
        )}
      </section>
    </div>
  )
}
