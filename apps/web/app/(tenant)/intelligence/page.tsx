import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Activity, ArrowRight, BedDouble, CalendarDays, CheckCircle2, CreditCard,
  Sparkles, TrendingUp,
} from 'lucide-react'
import {
  getIntelligenceKpis,
  getActivityFeed,
  getAnomalyAlerts,
  getCashFlowForecast,
} from '@/lib/data/intelligence'
import { formatDate, formatRelative } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Avatar } from '@/components/ui/avatar'
import { EmptyState } from '@/components/ui/feedback'
import { Table, THead, TBody, TFoot, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { ReportCard } from '@/components/reports/report-ui'

export const metadata: Metadata = { title: 'Intelligence' }

function humanRole(role: string) {
  const s = role.replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function daysUntilLabel(iso: string) {
  const daysUntil = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
  return daysUntil <= 0 ? 'Today' : daysUntil === 1 ? 'Tomorrow' : `In ${daysUntil} days`
}

const QUICK_LINKS = [
  { href: '/bookings/new', label: 'New booking',   Icon: BedDouble },
  { href: '/payments',     label: 'View payments', Icon: CreditCard },
  { href: '/housekeeping', label: 'Housekeeping',  Icon: Sparkles },
  { href: '/reports',      label: 'Full reports',  Icon: TrendingUp },
]

export default async function IntelligencePage() {
  const [kpis, feed, alerts, forecast] = await Promise.all([
    getIntelligenceKpis(),
    getActivityFeed(40),
    getAnomalyAlerts(),
    getCashFlowForecast(),
  ])

  const criticalCount = alerts.filter((a) => a.severity === 'critical').length
  const warningCount  = alerts.filter((a) => a.severity === 'warning').length

  const forecastTotal    = forecast.reduce((s, b) => s + b.invoiceTotal, 0)
  const forecastCollected= forecast.reduce((s, b) => s + b.invoiceReceived, 0)
  const forecastBalance  = forecast.reduce((s, b) => s + b.balance, 0)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        title="Intelligence"
        description="Your property’s live pulse: what’s happening, what needs attention, what’s coming in."
        meta={<Badge tone="success" dot>Live</Badge>}
        actions={
          <Button variant="secondary" asChild>
            <Link href="/intelligence/anomalies">Anomaly alerts</Link>
          </Button>
        }
      />

      <StatStrip columns={4}>
        <Stat
          label="Occupancy"
          value={`${kpis.occupancyPct}%`}
          hint={`${kpis.occupied} occupied · ${kpis.available} available`}
        />
        <Stat label="Revenue today" value={<Money value={kpis.todayRevenue} />} hint="Payments received today" />
        <Stat
          label="Needs attention"
          value={alerts.length}
          tone={criticalCount > 0 ? 'danger' : warningCount > 0 ? 'warning' : 'success'}
          hint={alerts.length === 0 ? 'All clear' : `${criticalCount} critical · ${warningCount} warning`}
        />
        <Stat
          label="Expected in 30 days"
          value={<Money value={forecastBalance} />}
          hint={`${forecast.length} upcoming check-in${forecast.length !== 1 ? 's' : ''}`}
        />
      </StatStrip>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Needs attention */}
        <div className="flex flex-col gap-6 lg:order-2">
          <ReportCard
            title="Needs attention"
            actions={alerts.length > 0 ? <Badge tone={criticalCount > 0 ? 'danger' : 'warning'}>{alerts.length}</Badge> : undefined}
            flush
          >
            {alerts.length === 0 ? (
              <EmptyState size="sm" icon={<CheckCircle2 />} title="All clear" description="Nothing unusual right now." />
            ) : (
              <ul className="max-h-[480px] divide-y divide-border-muted overflow-y-auto">
                {alerts.map((a) => (
                  <li key={a.id} className="flex flex-col gap-1.5 px-4 py-3.5 sm:px-5">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={a.severity} label={a.type.charAt(0) + a.type.slice(1).toLowerCase()} size="sm" />
                      {a.link && (
                        <Link
                          href={a.link}
                          className="inline-flex min-h-8 items-center gap-1 rounded-sm text-[13px] font-medium text-brand-text hover:underline"
                        >
                          Review <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                    <p className="text-sm font-medium text-text-primary">{a.title}</p>
                    <p className="text-[13px] leading-snug text-text-secondary">{a.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </ReportCard>

          <ReportCard title="Quick actions" flush>
            <ul className="divide-y divide-border-muted">
              {QUICK_LINKS.map(({ href, label, Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="group flex min-h-11 items-center gap-3 px-4 py-2.5 text-sm text-text-primary transition-colors hover:bg-surface-raised sm:px-5"
                  >
                    <Icon className="size-4 text-text-tertiary" aria-hidden="true" />
                    {label}
                    <ArrowRight className="ml-auto size-4 text-text-placeholder group-hover:text-text-secondary" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </ReportCard>
        </div>

        {/* Activity */}
        <div className="lg:order-1 lg:col-span-2">
          <ReportCard
            title="Recent activity"
            description={feed.length > 0 ? `Last ${feed.length} events` : undefined}
            actions={
              <Button variant="ghost" size="sm" asChild>
                <Link href="/activity">View all <ArrowRight aria-hidden="true" /></Link>
              </Button>
            }
            flush
          >
            {feed.length === 0 ? (
              <EmptyState
                icon={<Activity />}
                title="No activity yet"
                description="Events appear here as bookings, payments and changes are made."
              />
            ) : (
              <ol className="max-h-[600px] divide-y divide-border-muted overflow-y-auto">
                {feed.map((entry) => (
                  <li key={entry.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                    <Avatar name={entry.actor_name ?? 'System'} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug text-text-primary">{entry.description}</p>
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
            )}
          </ReportCard>
        </div>
      </div>

      {/* 30-day cash flow forecast */}
      <ReportCard
        title="Cash flow, next 30 days"
        description="Upcoming check-ins and what they still owe"
        flush
      >
        <dl className="grid grid-cols-3 divide-x divide-border-muted border-b border-border-muted bg-surface-raised">
          {[
            { label: 'Total billed', value: forecastTotal, cls: 'text-text-primary' },
            { label: 'Already paid', value: forecastCollected, cls: 'text-text-primary' },
            { label: 'Still owed', value: forecastBalance, cls: forecastBalance > 0 ? 'text-warning' : 'text-success' },
          ].map((s) => (
            <div key={s.label} className="px-4 py-3 sm:px-5">
              <dt className="text-xs text-text-tertiary">{s.label}</dt>
              <dd className={`mt-0.5 text-sm font-semibold sm:text-base ${s.cls}`}><Money value={s.value} /></dd>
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
                    <TH>Occupant</TH>
                    <TH>Room</TH>
                    <TH className="hidden lg:table-cell">Reference</TH>
                    <TH align="right">Billed</TH>
                    <TH align="right">Balance</TH>
                    <TH>Payment</TH>
                  </TR>
                </THead>
                <TBody>
                  {forecast.map((b) => (
                    <TR key={b.id} href={`/bookings/${b.id}`}>
                      <TD className="whitespace-nowrap">
                        <span className="block font-medium">{formatDate(b.check_in_date)}</span>
                        <span className="block text-xs text-text-tertiary">{daysUntilLabel(b.check_in_date)}</span>
                      </TD>
                      <TD>
                        <RowLink href={`/bookings/${b.id}`}>{b.occupant?.first_name} {b.occupant?.last_name}</RowLink>
                      </TD>
                      <TD muted>Room {b.room?.room_number}</TD>
                      <TD muted className="hidden lg:table-cell"><span className="ref-number">{b.booking_ref}</span></TD>
                      <TD align="right" muted><Money value={b.invoiceTotal} /></TD>
                      <TD align="right" className="font-semibold"><Money value={b.balance} /></TD>
                      <TD><StatusBadge status={b.invoicePaymentStatus} size="sm" /></TD>
                    </TR>
                  ))}
                </TBody>
                <TFoot>
                  <TR>
                    <TD colSpan={4} className="text-right">Total</TD>
                    <TD align="right"><Money value={forecastTotal} /></TD>
                    <TD align="right"><Money value={forecastBalance} /></TD>
                    <TD />
                  </TR>
                </TFoot>
              </Table>
            </div>
            <div className="md:hidden">
              <ListGroup inset={false} className="[&>ul]:border-0">
                {forecast.map((b) => (
                  <ListRow
                    key={b.id}
                    href={`/bookings/${b.id}`}
                    title={`${b.occupant?.first_name ?? ''} ${b.occupant?.last_name ?? ''}`}
                    subtitle={`${formatDate(b.check_in_date)} · ${daysUntilLabel(b.check_in_date)} · Room ${b.room?.room_number ?? '—'}`}
                    trailing={<Money value={b.balance} className="font-semibold" />}
                    meta={<StatusBadge status={b.invoicePaymentStatus} size="sm" />}
                  />
                ))}
              </ListGroup>
            </div>
          </>
        )}
      </ReportCard>
    </div>
  )
}
