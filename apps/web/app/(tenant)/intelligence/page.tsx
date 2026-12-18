import type { Metadata } from 'next'
import Link from 'next/link'
import { Activity, ArrowRight, CalendarDays, CheckCircle2, ChevronDown, ChevronRight } from 'lucide-react'
import {
  getIntelligenceKpis,
  getActivityFeed,
  getAnomalyAlerts,
  getCashFlowForecast,
} from '@/lib/data/intelligence'
import { formatDate, formatMoney, formatRelative } from '@/lib/format'
import { pendingPaymentWording } from '@/lib/audit-wording'
import { PageHeader } from '@/components/ui/page-header'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { EmptyState } from '@/components/ui/feedback'
import { Table, THead, TBody, TFoot, TR, TH, TD, RowLink } from '@/components/ui/table'
import { EMPTY, ReportCard } from '@/components/reports/report-ui'

export const metadata: Metadata = { title: 'Intelligence' }

function humanRole(role: string) {
  const s = role.replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function daysUntilLabel(iso: string) {
  const daysUntil = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
  return daysUntil <= 0 ? 'Today' : daysUntil === 1 ? 'Tomorrow' : `In ${daysUntil} days`
}

/** Plain names for alert kinds from the data layer. */
const ALERT_KIND: Record<string, string> = {
  'Stale Reservation': 'No payment yet',
  'Overdue Rent': 'Overdue',
  'Out of Order': 'Out of order',
  'Needs Cleaning': 'Needs cleaning',
}

/** The data layer writes raw amounts ("GH₵3400.00") and ISO dates; show them the app's way. */
function tidy(text: string) {
  return text
    .replace(/GH₵(\d+(?:\.\d{1,2})?)/g, (_, n: string) => formatMoney(Math.round(parseFloat(n) * 100)))
    .replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (_, iso: string) => formatDate(iso))
    // Same words as Debt aging: the count runs from check-in.
    .replace(/(\d+) days? overdue/g, (_, d: string) => `${d} days since check-in`)
}

export default async function IntelligencePage() {
  const [kpis, feed, alerts, forecast] = await Promise.all([
    getIntelligenceKpis(),
    getActivityFeed(40),
    getAnomalyAlerts(),
    getCashFlowForecast(),
  ])

  const criticalCount = alerts.filter((a) => a.severity === 'critical').length
  const warningCount  = alerts.filter((a) => a.severity === 'warning').length
  const infoCount     = alerts.length - criticalCount - warningCount
  const attention     = criticalCount + warningCount
  // Non-breaking spaces keep each number with its noun when meta lines wrap.
  const n = (count: number, noun: string, plural = `${noun}s`) => `${count} ${count === 1 ? noun : plural}`.replace(/ /g, '\u00a0')
  // Severity words match lib/status (Critical, Warning, Info). The headline counts critical +
  // warning only, so its hint lists exactly those; notes (info) are named separately.
  const attentionHint = attention === 0
    ? 'All clear'
    : [criticalCount && `${criticalCount}\u00a0critical`, warningCount && n(warningCount, 'warning')].filter(Boolean).join(' · ')
  const notesLine = infoCount > 0 ? `${n(infoCount, 'note')}, not counted` : null
  // Rooms neither occupied nor free are reserved, in repair or dirty; this page can't tell which.
  const otherRooms = Math.max(0, kpis.total - kpis.occupied - kpis.available)
  const unpaidArrivals = forecast.filter((b) => b.invoicePaymentStatus === 'unpaid').length
  const ALERTS_SHOWN = 5
  const FEED_SHOWN = 5

  const forecastTotal    = forecast.reduce((s, b) => s + b.invoiceTotal, 0)
  const forecastCollected= forecast.reduce((s, b) => s + b.invoiceReceived, 0)
  const forecastBalance  = forecast.reduce((s, b) => s + b.balance, 0)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        title="Intelligence"
        description="What’s happening now, what needs attention and what’s coming in."
        meta={<Badge tone="success" dot>Live</Badge>}
        actions={
          <Button variant="secondary" asChild>
            <Link href="/intelligence/anomalies">Alerts</Link>
          </Button>
        }
      />

      <StatStrip columns={4}>
        <Stat
          label="Occupancy tonight"
          info="Rooms occupied tonight ÷ all rooms. Held rooms are reserved, in repair or waiting to be cleaned."
          value={`${kpis.occupancyPct}%`}
          // Short words so the line fits a phone cell; the info tip says what "held" covers.
          hint={[n(kpis.occupied, 'occupied', 'occupied'), otherRooms > 0 && n(otherRooms, 'held', 'held'), n(kpis.available, 'free', 'free')].filter(Boolean).join(' · ')}
        />
        <Stat
          label="Earned today"
          info={`Room and extra-charge income from bookings on ${formatDate(new Date())}. Food and shop sales are in the owner digest.`}
          value={<Money value={kpis.todayRevenue} />}
          hint="Bookings only"
        />
        <Stat
          label="Needs attention"
          info="Critical and warning alerts below. Notes (info) are listed but not counted."
          value={attention}
          tone={criticalCount > 0 ? 'danger' : 'default'}
          hint={notesLine ? `${attentionHint} · ${notesLine}` : attentionHint}
        />
        <Stat
          label="Due from arrivals"
          info="Due from arrivals (30 days): what guests checking in over the next 30 days still owe. Part of Total owed; not yet overdue."
          value={<Money value={forecastBalance} />}
          hint={`Next 30 days · ${n(forecast.length, 'check-in')}`}
        />
      </StatStrip>

      {/* Needs attention leads (it is what the owner acts on); both cards stretch so the columns end together. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <ReportCard
            className="h-full"
            title="Needs attention"
            description={alerts.length > 0 ? [attention > 0 && `${n(attention, 'to act on', 'to act on')}`, infoCount > 0 && n(infoCount, 'note')].filter(Boolean).join(' · ') : undefined}
            flush
          >
            {alerts.length === 0 ? (
              <EmptyState size="sm" icon={<CheckCircle2 />} title="All clear" description="Nothing unusual right now." />
            ) : (
              <>
                <ul className="divide-y divide-border-muted">
                  {alerts.slice(0, ALERTS_SHOWN).map((a) => <AlertItem key={a.id} a={a} />)}
                </ul>
                {alerts.length > ALERTS_SHOWN && (
                  // No full alerts page exists for these, so the rest open in place.
                  <details className="group border-t border-border-muted">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 px-4 text-[13px] font-medium text-brand-text hover:underline sm:px-5 [&::-webkit-details-marker]:hidden">
                      <span className="group-open:hidden">Show all {alerts.length}</span>
                      <span className="hidden group-open:inline">Show fewer</span>
                      <ChevronDown className="size-4 transition-transform duration-fast group-open:rotate-180" aria-hidden="true" />
                    </summary>
                    <ul className="divide-y divide-border-muted border-t border-border-muted">
                      {alerts.slice(ALERTS_SHOWN).map((a) => <AlertItem key={a.id} a={a} />)}
                    </ul>
                  </details>
                )}
              </>
            )}
          </ReportCard>
        </div>

        <div className="lg:col-span-2">
          <ReportCard
            className="h-full"
            title="Recent activity"
            description={feed.length > 0 ? 'Latest first' : undefined}
            flush
          >
            {feed.length === 0 ? (
              <EmptyState
                icon={<Activity />}
                title="No activity yet"
                description="Events appear here as bookings, payments and changes are made."
              />
            ) : (
              <>
              <ol className="divide-y divide-border-muted">
                {feed.slice(0, FEED_SHOWN).map((entry) => (
                  <li key={entry.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                    <Avatar name={entry.actor_name ?? 'System'} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug text-text-primary">{pendingPaymentWording(entry)?.description ?? entry.description}</p>
                      {(entry.actor_name || entry.actor_role) && (
                        <p className="mt-0.5 text-xs text-text-tertiary">
                          {[entry.actor_name, entry.actor_role ? humanRole(entry.actor_role) : null].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                    <time dateTime={entry.occurred_at} className="shrink-0 whitespace-nowrap text-xs text-text-tertiary">
                      {formatRelative(entry.occurred_at)}
                    </time>
                  </li>
                ))}
              </ol>
              {feed.length > FEED_SHOWN && (
                <Link
                  href="/activity"
                  className="flex min-h-11 items-center gap-1.5 border-t border-border-muted px-4 text-[13px] font-medium text-brand-text hover:underline sm:px-5"
                >
                  View all activity <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              )}
              </>
            )}
          </ReportCard>
        </div>
      </div>

      {/* 30-day cash flow forecast */}
      <ReportCard
        title="Cash flow, next 30 days"
        description={forecast.length > 0 ? `${n(forecast.length, 'arriving', 'arriving')} · ${n(unpaidArrivals, 'awaiting payment', 'awaiting payment')}` : 'Upcoming check-ins and what they still owe'}
        flush
      >
        <dl className="grid grid-cols-1 divide-y divide-border-muted border-b border-border-muted bg-surface-raised sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            { label: 'Billed', value: forecastTotal },
            { label: 'Already paid', value: forecastCollected },
            { label: 'Due from arrivals', value: forecastBalance },
          ].map((s) => (
            <div key={s.label} className="flex items-baseline justify-between gap-3 px-4 py-2.5 sm:block sm:px-5 sm:py-3">
              <dt className="text-xs text-text-tertiary">{s.label}</dt>
              <dd className="text-sm font-semibold text-text-primary sm:mt-0.5 sm:text-base"><Money value={s.value} /></dd>
            </div>
          ))}
        </dl>

        {forecast.length === 0 ? (
          <EmptyState
            icon={<CalendarDays />}
            title="No upcoming check-ins"
            description="Confirmed bookings for the next 30 days appear here."
            action={<Button asChild><Link href="/bookings/new">Create booking</Link></Button>}
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table caption="Upcoming check-ins, next 30 days">
                <THead>
                  <TR>
                    <TH>Check-in</TH>
                    <TH>Guest</TH>
                    <TH>Room</TH>
                    <TH className="hidden lg:table-cell">Reference</TH>
                    <TH align="right">Billed</TH>
                    <TH align="right">Still due</TH>
                    <TH>Payment</TH>
                  </TR>
                </THead>
                <TBody>
                  {forecast.map((b) => (
                    <TR key={b.id} href={`/bookings/${b.id}`}>
                      <TD className="whitespace-nowrap" label="Check-in">
                        <span className="block font-medium">{formatDate(b.check_in_date)}</span>
                        <span className="block text-xs text-text-tertiary">{daysUntilLabel(b.check_in_date)}</span>
                      </TD>
                      <TD label="Guest">
                        <RowLink href={`/bookings/${b.id}`}>{b.occupant?.first_name} {b.occupant?.last_name}</RowLink>
                      </TD>
                      <TD muted label="Room">Room {b.room?.room_number}</TD>
                      <TD muted className="hidden lg:table-cell" label="Reference"><span className="ref-number">{b.booking_ref}</span></TD>
                      <TD align="right" muted label="Billed"><Money value={b.invoiceTotal} /></TD>
                      <TD align="right" className="font-semibold" label="Still due"><Money value={b.balance} tone={b.balance === 0 ? 'muted' : 'default'} /></TD>
                      <TD label="Payment"><StatusBadge status={b.invoicePaymentStatus} size="sm" /></TD>
                    </TR>
                  ))}
                </TBody>
                <TFoot>
                  <TR>
                    <TD colSpan={4} className="text-right">Total</TD>
                    <TD align="right" label="Billed"><Money value={forecastTotal} /></TD>
                    <TD align="right" label="Still due"><Money value={forecastBalance} /></TD>
                    <TD />
                  </TR>
                </TFoot>
              </Table>
            </div>
            <div className="md:hidden">
              {/* Names wrap and details get their own lines, so nothing important is cut. The right
                  column holds only the amount (still due, or paid when nothing is due) and its badge. */}
              <ul className="divide-y divide-border-muted">
                {forecast.map((b) => (
                  <li key={b.id}>
                    <Link href={`/bookings/${b.id}`} className="flex items-start gap-3 px-4 py-3 active:bg-surface-raised">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-text-primary">
                          {`${b.occupant?.first_name ?? ''} ${b.occupant?.last_name ?? ''}`}
                        </span>
                        <span className="block text-[13px] text-text-secondary">Room {b.room?.room_number ?? EMPTY}</span>
                        <span className="block text-xs text-text-tertiary">{formatDate(b.check_in_date)} · {daysUntilLabel(b.check_in_date)}</span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <Money value={b.balance > 0 ? b.balance : b.invoiceReceived} className="text-sm font-semibold text-text-primary" />
                        <StatusBadge status={b.invoicePaymentStatus} size="sm" />
                      </span>
                      <ChevronRight className="mt-0.5 size-4 shrink-0 text-text-placeholder" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </ReportCard>
    </div>
  )
}

type AlertRow = Awaited<ReturnType<typeof getAnomalyAlerts>>[number]

function AlertItem({ a }: { a: AlertRow }) {
  return (
    <li className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {/* Severity uses the shared status words; the kind of alert sits beside it. */}
          <StatusBadge status={a.severity} size="sm" />
          <span className="text-xs text-text-tertiary">{ALERT_KIND[a.type] ?? a.type.charAt(0) + a.type.slice(1).toLowerCase()}</span>
        </div>
        <p className="text-sm font-medium text-text-primary">{tidy(a.title)}</p>
        <p className="text-[13px] leading-snug text-text-secondary">{tidy(a.detail)}</p>
      </div>
      {a.link && (
        <Link
          href={a.link}
          className="-my-1.5 -mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-sm px-2 text-[13px] font-medium text-brand-text hover:underline md:min-h-8"
          aria-label={`Review: ${tidy(a.title)}`}
        >
          Review <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      )}
    </li>
  )
}
