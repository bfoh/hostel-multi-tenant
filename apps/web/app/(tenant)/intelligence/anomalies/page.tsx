import type { Metadata } from 'next'
import { AlertCircle, AlertTriangle, Info, ShieldCheck } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { headers } from 'next/headers'
import { formatDateTime, formatNumber } from '@/lib/format'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { StatusBadge, Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Alert, EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Anomaly Alerts' }

const SEVERITY_ICON: Record<string, { icon: React.ElementType; cls: string }> = {
  critical: { icon: AlertCircle,   cls: 'text-danger' },
  warning:  { icon: AlertTriangle, cls: 'text-warning' },
  info:     { icon: Info,          cls: 'text-info' },
}

function humanMetric(metric: string) {
  const s = (metric ?? '').replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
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
        breadcrumbs={[{ label: 'Intelligence', href: '/intelligence' }, { label: 'Anomaly alerts' }]}
        title="Anomaly alerts"
        description="Unusual patterns in revenue, occupancy and payments, spotted automatically."
        meta={criticalCount > 0 ? <Badge tone="danger" dot>{criticalCount} critical</Badge> : undefined}
      />

      <section aria-labelledby="alert-history" className="flex flex-col gap-3">
        <SectionHeader title={<span id="alert-history">Alert history</span>} description={alertList.length > 0 ? `Latest ${formatNumber(alertList.length)}` : undefined} />
        {alertList.length === 0 ? (
          <Card>
            <EmptyState
              icon={<ShieldCheck />}
              title="No alerts yet"
              description="Alerts appear here when something unusual is detected."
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
          <Alert tone="neutral" title="No rules set up">
            Default rules are added when your workspace is set up. Contact support if this list stays empty.
          </Alert>
        ) : (
          <Card>
            <ul className="grid divide-y divide-border-muted sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
              {ruleList.map((r) => (
                <li key={r.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:border-b sm:border-border-muted sm:px-5">
                  <div className="min-w-0">
                    <p className={`text-sm font-medium ${r.is_enabled ? 'text-text-primary' : 'text-text-tertiary'}`}>{r.name}</p>
                    <p className="text-xs text-text-tertiary">Looks back {r.window_days} days · {r.is_enabled ? 'On' : 'Paused'}</p>
                  </div>
                  <StatusBadge status={r.severity ?? 'info'} size="sm" />
                </li>
              ))}
            </ul>
          </Card>
        )}
        <p className="text-xs text-text-tertiary">
          Rules are checked every 15 minutes once the server&apos;s scheduled check is switched on.
        </p>
      </section>
    </div>
  )
}
