import * as React from 'react'
import type { DailyReport } from '@/lib/reports/daily'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money, MoneyDelta } from '@/components/ui/money'
import Link from 'next/link'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { formatMoney, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

interface Props {
  report: DailyReport
  yesterday?: DailyReport | null
  /** Today's view: each tile opens its live list. Off for past days, whose lists have moved on. */
  links?: boolean
  /** One headline figure per row under 380 px (narrow phones, the Owner Today page) */
  stackNarrow?: boolean
}

/**
 * Read-only daily digest. Used by today's view (tiles open their lists) and
 * the per-day history view. Amounts are pesewas.
 */
export function DigestCard({ report, yesterday, links = false, stackNarrow = false }: Props) {
  // Compare the whole percentages people see (88% → 83% reads as 5 points, not 4.2).
  const occDelta = yesterday ? Math.round(Number(report.occupancy_pct)) - Math.round(Number(yesterday.occupancy_pct)) : null
  const alertCount = report.anomalies_critical + report.anomalies_warning
  // One breakdown everywhere: Occupied · Reserved · Repair · Dirty · Free.
  const roomsFree = Math.max(0, report.rooms_total - report.rooms_occupied - report.rooms_reserved - report.rooms_maintenance - report.rooms_dirty)
  const revDelta = yesterday ? Number(report.revenue_total) - Number(yesterday.revenue_total) : null
  const hasAlerts = report.anomalies_critical > 0 || report.anomalies_warning > 0

  return (
    <div className="flex flex-col gap-8">
      {hasAlerts && (
        // Today's banner is one link to the alerts list: a line per count, then the most urgent message.
        // (The daily report holds counts by severity and the first message only, not a count per alert type.)
        <Alert
          tone={report.anomalies_critical > 0 ? 'danger' : 'warning'}
          // Fill only, no border
          className={cn('border-transparent', links && 'relative transition-colors duration-fast hover:brightness-[0.98]')}
          title={
            links ? (
              <Link href="/intelligence" className="after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-[hsl(var(--color-brand-text))]">
                {alertCount === 1 ? '1 alert needs a look' : `${alertCount} alerts need a look`}
              </Link>
            ) : (
              `${alertCount === 1 ? '1 alert' : `${alertCount} alerts`} that day`
            )
          }
          action={
            links ? (
              <span className="inline-flex items-center gap-1 text-sm font-medium text-text-primary" aria-hidden="true">
                Review <ChevronRight className="size-4" />
              </span>
            ) : undefined
          }
        >
          {/* Counts on one line, then the most urgent message */}
          <p className="num font-medium text-text-primary">
            {[
              report.anomalies_critical > 0 && `${formatNumber(report.anomalies_critical)} critical`,
              report.anomalies_warning > 0 && `${formatNumber(report.anomalies_warning)} warning${report.anomalies_warning === 1 ? '' : 's'}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {/* Non-breaking hyphens keep room numbers like B-109 on one line */}
          {report.first_anomaly_msg && <p className="mt-1">Most urgent: {report.first_anomaly_msg.replace(/(\w)-(\w)/g, '$1\u2011$2')}</p>}
        </Alert>
      )}

      <StatStrip columns={4} stackNarrow={stackNarrow}>
        <Stat
          label="Occupancy"
          info="Rooms occupied that night ÷ all rooms."
          value={`${Math.round(Number(report.occupancy_pct))}%`}
          href={links ? '/rooms' : undefined}
          delta={occDelta !== null && Math.round(occDelta) !== 0 ? <PointsDelta value={occDelta} /> : undefined}
          hint={occDelta === null ? undefined : Math.round(occDelta) === 0 ? 'Same as the day before' : 'vs the day before'}
        />
        <Stat
          label="Earned"
          info="Earned: booking income (rooms and extras) plus food, shop and walk-in sales that day. Reports’ Earned counts bookings only, so the two differ. The breakdown is below."
          value={<Money value={report.revenue_total} />}
          href={links ? '/payments' : undefined}
          delta={revDelta !== null && revDelta !== 0 ? <MoneyDelta value={revDelta} /> : undefined}
          hint={revDelta === null ? undefined : revDelta === 0 ? 'Same as the day before' : 'vs the day before'}
        />
        <Stat
          label="Total owed"
          info="Everything guests still owe on active bookings, including guests arriving soon and instalments due later (for example next semester)."
          value={<Money value={report.outstanding_balance} />}
          href={links ? '/reports/debt-aging' : undefined}
          hint="Includes upcoming arrivals"
        />
        <Stat
          label="Late instalments"
          info="Payment-plan instalments past their due date."
          value={formatNumber(report.overdue_installments_count)}
          href={links ? '/payments' : undefined}
          hint={report.overdue_installments_count > 0 ? <>Worth {formatMoney(report.overdue_installments_amount)}</> : 'None'}
        />
      </StatStrip>

      <FigureStrip title="Movement" className="grid-cols-4">
        <Figure k="Arriving" v={formatNumber(report.arrivals_today)} zero={report.arrivals_today === 0} href={links ? '/ops' : undefined} />
        <Figure k="Due out" v={formatNumber(report.departures_today)} zero={report.departures_today === 0} href={links ? '/ops' : undefined} />
        <Figure k="No-shows" v={formatNumber(report.no_shows_today)} zero={report.no_shows_today === 0} />
        <Figure k="Walk-ins" v={formatNumber(report.walkin_count)} zero={report.walkin_count === 0} />
      </FigureStrip>

      {/* Two lists side by side; the cards stretch so both columns end together */}
        <div className="grid gap-8 sm:grid-cols-2 sm:gap-6 xl:gap-8">
          <RoomsBreakdown
            slot={links}
            total={report.rooms_total}
            parts={[
              // Kit room-state tones: occupied brand, reserved info, repair warning, dirty danger, free success
              { key: 'Occupied', n: report.rooms_occupied, swatch: 'bg-brand', href: links ? '/rooms' : undefined },
              { key: 'Reserved', n: report.rooms_reserved, swatch: 'bg-info-solid', href: links ? '/bookings?status=confirmed' : undefined },
              { key: 'Repair', n: report.rooms_maintenance, swatch: 'bg-warning-solid', href: links ? '/rooms?view=out' : undefined },
              { key: 'Needs cleaning', n: report.rooms_dirty, swatch: 'bg-danger-solid', href: links ? '/housekeeping' : undefined },
              { key: 'Free', n: roomsFree, swatch: 'bg-success-solid', href: links ? '/rooms?view=empty' : undefined },
            ]}
          />

          <Section title="Earned, by source">
            <Row slot={links} k="Bookings (rooms and extras)" v={<Money value={report.revenue_rooms} />} zero={Number(report.revenue_rooms) === 0} href={links ? '/payments' : undefined} />
            <Row slot={links} k="Food" v={<Money value={report.revenue_food} />} zero={Number(report.revenue_food) === 0} href={links ? '/food/orders' : undefined} />
            <Row slot={links} k="Shop and bar" v={<Money value={report.revenue_pos} />} zero={Number(report.revenue_pos) === 0} />
            <Row slot={links} k="Walk-in" v={<Money value={report.revenue_walkin} />} zero={Number(report.revenue_walkin) === 0} />
            <Row slot={links} k="Earned" v={<Money value={report.revenue_total} />} strong />
            <Row slot={links} k="Deposits held (not sales)" v={<Money value={report.revenue_deposits} />} zero={Number(report.revenue_deposits) === 0} />
          </Section>
        </div>

      <FigureStrip title="Cash drawer" className="grid-cols-2 sm:grid-cols-4">
        <Figure k="Expected" v={<Money value={report.cash_expected} />} zero={Number(report.cash_expected) === 0} href={links ? '/shift-closeout' : undefined} />
        <Figure k="Counted" v={<Money value={report.cash_counted} />} zero={Number(report.cash_counted) === 0} href={links ? '/shift-closeout' : undefined} />
        <Figure
          k="Variance"
          v={<Money value={report.cash_variance} tone={report.cash_variance < 0 ? 'negative' : 'default'} sign={report.cash_variance > 0 ? 'always' : 'auto'} />}
          zero={Number(report.cash_variance) === 0}
        />
        <Figure
          k="Bank drafts waiting"
          v={formatNumber(report.bank_drafts_pending)}
          zero={report.bank_drafts_pending === 0}
          href={links ? '/payments/drafts' : undefined}
        />
      </FigureStrip>
    </div>
  )
}

type Part = { key: string; n: number; swatch: string; href?: string }

/** Rooms as one stacked bar (Occupied · Reserved · Repair · Dirty · Free) with
 *  a legend that doubles as the list of counts. The bar is decorative; the
 *  legend carries the numbers for screen readers. */
function RoomsBreakdown({ total, parts, slot }: { total: number; parts: Part[]; slot?: boolean }) {
  const occupied = parts[0]?.n ?? 0
  return (
    <section aria-label="Rooms" className="flex flex-col">
      <h2 className="mb-2 font-sans text-[13px] font-semibold text-text-secondary">Rooms</h2>
      <div className="flex-1 rounded-lg border border-border bg-surface">
        <div className="px-4 pb-3 pt-3.5">
          <p className="text-sm text-text-secondary">
            <span className="num text-base font-semibold text-text-primary">{formatNumber(occupied)}</span> of{' '}
            <span className="num">{formatNumber(total)}</span> occupied
          </p>
          <div className="mt-2.5 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {total > 0 &&
              parts
                .filter((p) => p.n > 0)
                .map((p) => <span key={p.key} className={cn('h-full first:rounded-l-full last:rounded-r-full', p.swatch)} style={{ flexGrow: p.n, flexBasis: 0 }} />)}
          </div>
        </div>
        <dl className="divide-y divide-border-muted border-t border-border-muted">
          {parts.map((p) => (
            <Row
              key={p.key}
              k={
                <span className="inline-flex items-center gap-2">
                  <span className={cn('size-2.5 shrink-0 rounded-sm', p.swatch)} aria-hidden="true" />
                  {p.key}
                </span>
              }
              v={formatNumber(p.n)}
              zero={p.n === 0}
              href={p.href}
              slot={slot}
            />
          ))}
        </dl>
      </div>
    </section>
  )
}

/** A titled strip of figures: Movement (4 counts) and Cash drawer (4 amounts, 2 per row on phones). */
function FigureStrip({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2 font-sans text-[13px] font-semibold text-text-secondary">{title}</h2>
      <dl className={cn('-mb-px grid overflow-hidden rounded-lg border border-border bg-surface [&>*]:shadow-[inset_-1px_-1px_0_hsl(var(--color-border-muted))]', className)}>
        {children}
      </dl>
    </section>
  )
}

/** One figure: value over its label; with href the whole cell opens its list. */
function Figure({ k, v, zero, href }: { k: string; v: React.ReactNode; zero?: boolean; href?: string }) {
  return (
    <div className={cn('relative flex min-h-[4.5rem] min-w-0 flex-col justify-center gap-0.5 px-3 py-3 sm:px-4', href && 'transition-colors duration-fast hover:bg-surface-raised')}>
      <dt className="flex items-center gap-1 text-[13px] leading-4 text-text-secondary">
        {href ? (
          <Link
            href={href}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-[hsl(var(--color-brand-text))]"
          >
            {k}
          </Link>
        ) : (
          k
        )}
        {href && <ChevronRight className="size-3.5 shrink-0 text-text-placeholder" aria-hidden="true" />}
      </dt>
      <dd className={cn('num order-first truncate text-lg font-semibold leading-7 sm:text-xl', zero ? 'font-normal text-text-tertiary' : 'text-text-primary')}>{v}</dd>
    </div>
  )
}

function PointsDelta({ value }: { value: number }) {
  const s = value > 0 ? '+' : value < 0 ? '\u2212' : ''
  return (
    <span className={cn('num', value > 0 && 'text-success', value < 0 && 'text-danger')}>
      {s}
      {Math.round(Math.abs(value))} point{Math.round(Math.abs(value)) === 1 ? '' : 's'}
    </span>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col">
      <h2 className="mb-2 font-sans text-[13px] font-semibold text-text-secondary">{title}</h2>
      <dl className="flex-1 divide-y divide-border-muted rounded-lg border border-border bg-surface">{children}</dl>
    </section>
  )
}


/** A label and value. `zero` greys the value so the counts that matter stand out;
 *  `href` makes the whole row open its list (a stretched link, so the <dl> stays valid). */
/** `slot` reserves the chevron's space on rows that don't link, so amounts line up in today's view. */
function Row({ k, v, strong, zero, href, slot }: { k: React.ReactNode; v: React.ReactNode; strong?: boolean; zero?: boolean; href?: string; slot?: boolean }) {
  return (
    <div
      className={cn(
        'flex min-h-11 items-center justify-between gap-4 px-4 py-2.5',
        strong && 'bg-surface-raised',
        href && 'relative transition-colors duration-fast first:rounded-t-lg last:rounded-b-lg hover:bg-surface-raised',
      )}
    >
      <dt className={cn('text-sm', strong ? 'font-medium text-text-primary' : 'text-text-secondary')}>
        {href ? (
          <Link
            href={href}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-[hsl(var(--color-brand-text))]"
          >
            {k}
          </Link>
        ) : (
          k
        )}
      </dt>
      <dd
        className={cn(
          'num flex items-center gap-1.5 text-right text-sm',
          zero ? 'font-normal text-text-tertiary' : 'text-text-primary',
          !zero && (strong ? 'font-semibold' : 'font-medium'),
        )}
      >
        {v}
        {href ? <ChevronRight className="-mr-1 size-4 shrink-0 text-text-placeholder" aria-hidden="true" /> : slot && <span className="-mr-1 size-4 shrink-0" aria-hidden="true" />}
      </dd>
    </div>
  )
}
