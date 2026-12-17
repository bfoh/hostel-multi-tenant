import type { DailyReport } from '@/lib/reports/daily'
import { ListRow } from '@/components/ui/list-row'
import { Money } from '@/components/ui/money'
import { formatDate } from '@/lib/format'

/** One past digest in the history list (render inside a ListGroup). */
export function HistoryRow({ report }: { report: DailyReport }) {
  return (
    <ListRow
      href={`/owner-digest/${report.report_date}`}
      title={formatDate(report.report_date, 'weekday')}
      subtitle={`Occupancy ${Number(report.occupancy_pct).toFixed(0)}%`}
      trailing={<Money value={report.revenue_total} />}
    />
  )
}
