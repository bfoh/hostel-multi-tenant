import type { DailyReport } from '@/lib/reports/daily'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money, MoneyDelta } from '@/components/ui/money'
import { Alert } from '@/components/ui/alert'
import { formatMoney, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

interface Props {
  report: DailyReport
  yesterday?: DailyReport | null
}

/**
 * Read-only daily digest. Pure data render — no drill-downs.
 * Used by today's view and the per-day history view. Amounts are pesewas.
 */
export function DigestCard({ report, yesterday }: Props) {
  const occDelta = yesterday ? Number(report.occupancy_pct) - Number(yesterday.occupancy_pct) : null
  const revDelta = yesterday ? Number(report.revenue_total) - Number(yesterday.revenue_total) : null
  const hasAlerts = report.anomalies_critical > 0 || report.anomalies_warning > 0

  return (
    <div className="flex flex-col gap-8">
      {hasAlerts && (
        <Alert
          tone={report.anomalies_critical > 0 ? 'danger' : 'warning'}
          title={[
            report.anomalies_critical > 0 && `${report.anomalies_critical} critical alert${report.anomalies_critical === 1 ? '' : 's'}`,
            report.anomalies_warning > 0 && `${report.anomalies_warning} warning${report.anomalies_warning === 1 ? '' : 's'}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        >
          {report.first_anomaly_msg}
        </Alert>
      )}

      <StatStrip columns={2}>
        <Stat
          label="Occupancy"
          value={`${Number(report.occupancy_pct).toFixed(1)}%`}
          delta={occDelta !== null ? <PointsDelta value={occDelta} /> : undefined}
          hint={occDelta !== null ? 'vs yesterday' : undefined}
        />
        <Stat
          label="Revenue today"
          value={<Money value={report.revenue_total} />}
          delta={revDelta !== null ? <MoneyDelta value={revDelta} /> : undefined}
          hint={revDelta !== null ? 'vs yesterday' : undefined}
        />
        <Stat label="Outstanding" value={<Money value={report.outstanding_balance} />} />
        <Stat
          label="Overdue instalments"
          value={formatNumber(report.overdue_installments_count)}
          hint={formatMoney(report.overdue_installments_amount)}
          tone={report.overdue_installments_count > 0 ? 'warning' : 'default'}
        />
      </StatStrip>

      <div className="grid gap-8 sm:grid-cols-2 sm:gap-6">
        <Section title="Rooms">
          <Row k="Occupied" v={`${formatNumber(report.rooms_occupied)} of ${formatNumber(report.rooms_total)}`} />
          <Row k="Reserved" v={formatNumber(report.rooms_reserved)} />
          <Row k="Dirty" v={formatNumber(report.rooms_dirty)} />
          <Row k="Maintenance" v={formatNumber(report.rooms_maintenance)} />
        </Section>

        <Section title="Movement">
          <Row k="Arrivals" v={formatNumber(report.arrivals_today)} />
          <Row k="Departures" v={formatNumber(report.departures_today)} />
          <Row k="No-shows" v={formatNumber(report.no_shows_today)} />
          <Row k="Walk-ins" v={formatNumber(report.walkin_count)} />
        </Section>

        <Section title="Revenue breakdown">
          <Row k="Rooms" v={<Money value={report.revenue_rooms} />} />
          <Row k="Food" v={<Money value={report.revenue_food} />} />
          <Row k="Point of sale" v={<Money value={report.revenue_pos} />} />
          <Row k="Walk-in" v={<Money value={report.revenue_walkin} />} />
          <Row k="Deposits" v={<Money value={report.revenue_deposits} />} />
        </Section>

        <Section title="Cash">
          <Row k="Expected" v={<Money value={report.cash_expected} />} />
          <Row k="Counted" v={<Money value={report.cash_counted} />} />
          <Row
            k="Variance"
            v={<Money value={report.cash_variance} tone={report.cash_variance < 0 ? 'negative' : 'default'} sign={report.cash_variance > 0 ? 'always' : 'auto'} />}
          />
          <Row k="Bank drafts pending" v={formatNumber(report.bank_drafts_pending)} />
        </Section>
      </div>
    </div>
  )
}

function PointsDelta({ value }: { value: number }) {
  const s = value > 0 ? '+' : value < 0 ? '\u2212' : ''
  return (
    <span className={cn('num', value > 0 && 'text-success', value < 0 && 'text-danger')}>
      {s}
      {Math.abs(value).toFixed(1)} pts
    </span>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2 px-1 font-sans text-[13px] font-semibold text-text-secondary">{title}</h2>
      <dl className="divide-y divide-border-muted rounded-lg border border-border bg-surface">{children}</dl>
    </section>
  )
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 px-4 py-2.5">
      <dt className="text-sm text-text-secondary">{k}</dt>
      <dd className="num text-right text-sm font-medium text-text-primary">{v}</dd>
    </div>
  )
}
