import type { Metadata } from 'next'
import { AlertCircle, AlertTriangle, Info, ShieldCheck } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { headers } from 'next/headers'
import { formatDateTime, formatNumber } from '@/lib/format'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { StatusBadge, Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Alerts' }

const SEVERITY_ICON: Record<string, { icon: React.ElementType; cls: string }> = {
  critical: { icon: AlertCircle,   cls: 'text-danger' },
  warning:  { icon: AlertTriangle, cls: 'text-warning' },
  info:     { icon: Info,          cls: 'text-info' },
}

function humanMetric(metric: string) {
  const s = (metric ?? '').replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** What a rule looks at, in words. Only trend rules use the look-back window, so only they mention it. */
function ruleCheck(metric: string, windowDays: number) {
  const m = metric ?? ''
  if (m === 'overdue_balance') return 'Any unpaid balance after check-in'
  if (m === 'stale_reservation') return 'Reservations still unpaid after the set time'
  if (m === 'room_out_of_order') return 'Any room marked out of order'
  if (/drop|rise|spike|trend|revenue|occupancy/.test(m)) return `${humanMetric(m)} · compares the last ${windowDays} days`
  return humanMetric(m)
}

export default async function AnomalyAlertsPage() {
  const headersList = await headers()
  const tenantId    = headersList.get('x-tenant-id')

  const supabase = createAdminClient()

  const [{ data: alerts }, { data: rules }] = await Promise.all([
    supabase
      .from('anomaly_alerts')
      .select('*')
      .eq('tenant_id', tenantId ?? '')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('anomaly_rules')
      .select('*')
      .eq('tenant_id', tenantId ?? '')
      .order('created_at'),
  ])

  const alertList = (alerts as any[] | null) ?? []
  const ruleList = (rules as any[] | null) ?? []
  const enabledCount = ruleList.filter((r) => r.is_enabled).length
  const criticalCount = alertList.filter((a) => a.severity === 'critical').length

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        breadcrumbs={[{ label: 'Intelligence', href: '/intelligence' }, { label: 'Alerts' }]}
        title="Alerts"
        description="Unusual changes in earnings, occupancy and payments, and the rules that spot them."
        meta={criticalCount > 0 ? <Badge tone="danger" dot>{criticalCount} critical</Badge> : undefined}
      />

      {alertList.length === 0 && ruleList.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ShieldCheck />}
            title="No alerts yet"
            description="When earnings, occupancy or payments change in an unusual way, you’ll see it here. Your alert rules will be listed here too."
          />
        </Card>
      ) : (
      <>

      <section aria-labelledby="alert-history" className="flex flex-col gap-3">
        <SectionHeader title={<span id="alert-history">Alert history</span>} description={alertList.length > 0 ? `Latest ${formatNumber(alertList.length)}` : undefined} />
        {alertList.length === 0 ? (
          <Card>
            <EmptyState
              size="sm"
              icon={<ShieldCheck />}
              title="No alerts yet"
              description="Nothing unusual so far."
            />
          </Card>
        ) : (
          <Card>
            <ul className="divide-y divide-border-muted">
              {alertList.map((alert) => {
                const sev = SEVERITY_ICON[alert.severity as string] ?? SEVERITY_ICON.info
                const Icon = sev.icon
                return (
                  <li key={alert.id} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                    <Icon className={`mt-0.5 size-4 shrink-0 ${sev.cls}`} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-text-primary">{alert.message}</p>
                      <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-text-tertiary">
                        <span>{humanMetric(alert.metric)}</span>
                        <span>{formatDateTime(alert.created_at)}</span>
                        {alert.sms_sent && <span>SMS sent</span>}
                      </p>
                    </div>
                    <StatusBadge status={alert.severity ?? 'info'} size="sm" />
                  </li>
                )
              })}
            </ul>
          </Card>
        )}
      </section>

      <section aria-labelledby="rules" className="flex flex-col gap-3">
        <SectionHeader
          title={<span id="rules">Rules</span>}
          description={ruleList.length > 0 ? `${enabledCount} of ${ruleList.length} switched on` : undefined}
        />
        {ruleList.length === 0 ? (
          <Card>
            <EmptyState size="sm" icon={<ShieldCheck />} title="No rules yet" description="Contact support to add alert rules." />
          </Card>
        ) : (
          <Card>
            {/* One column: name and what it checks, then its severity, then whether it is on. */}
            <ul className="divide-y divide-border-muted">
              {ruleList.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-medium ${r.is_enabled ? 'text-text-primary' : 'text-text-tertiary'}`}>{r.name}</p>
                    <p className="text-xs text-text-tertiary">{ruleCheck(r.metric, r.window_days)}</p>
                  </div>
                  <StatusBadge status={r.severity ?? 'info'} size="sm" />
                  <Badge tone={r.is_enabled ? 'success' : 'neutral'} size="sm" className="w-16 justify-center">
                    {r.is_enabled ? 'On' : 'Paused'}
                  </Badge>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>
      </>
      )}
    </div>
  )
}
