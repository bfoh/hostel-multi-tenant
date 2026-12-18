/**
 * Anomaly detection engine.
 * Called by the /api/cron/anomaly-check route (triggered by Vercel Cron or manually).
 * For each tenant with enabled rules, evaluates metrics and fires alerts.
 */

import { createAdminClient } from '@/lib/supabase/admin'
import { getBookingReceiptBreakdown, getBookingRevenueBreakdown } from '@/lib/data/booking-finance'

export interface AnomalyResult {
  tenantId:  string
  metric:    string
  severity:  string
  message:   string
  details:   Record<string, unknown>
  ruleId:    string
}

/** Run all enabled rules for a single tenant. Returns any triggered anomalies. */
export async function detectAnomalies(tenantId: string): Promise<AnomalyResult[]> {
  const supabase = createAdminClient()

  const { data: rules } = await supabase
    .from('anomaly_rules')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('is_enabled', true)

  if (!rules || rules.length === 0) return []

  const results: AnomalyResult[] = []
  const now = new Date()

  for (const rule of rules) {
    try {
      const anomaly = await evaluateRule(tenantId, rule, now, supabase)
      if (anomaly) results.push(anomaly)
    } catch {
      // Don't let one rule failure block others
    }
  }

  return results
}

async function evaluateRule(
  tenantId: string,
  rule: any,
  now: Date,
  supabase: ReturnType<typeof createAdminClient>,
): Promise<AnomalyResult | null> {
  switch (rule.metric) {
    case 'revenue_drop':      return checkRevenueDrop(tenantId, rule, now, supabase)
    case 'occupancy_low':     return checkOccupancyLow(tenantId, rule, now, supabase)
    case 'payment_drought':   return checkPaymentDrought(tenantId, rule, now, supabase)
    case 'large_cash_payment': return checkLargeCashPayment(tenantId, rule, now, supabase)
    case 'high_discount':     return checkHighDiscount(tenantId, rule, now, supabase)
    case 'shift_discrepancy': return checkShiftDiscrepancy(tenantId, rule, now, supabase)
    default:                  return null
  }
}

/** Revenue this week vs same period last week. Alert if drop > threshold% */
async function checkRevenueDrop(tenantId: string, rule: any, now: Date, _supabase: any): Promise<AnomalyResult | null> {
  const days = rule.window_days ?? 7
  const periodEnd   = now.toISOString()
  const periodStart = new Date(now.getTime() - days * 86400000).toISOString()
  const prevStart   = new Date(now.getTime() - days * 2 * 86400000).toISOString()

  const [current, previous] = await Promise.all([
    getBookingRevenueBreakdown(tenantId, periodStart, periodEnd),
    getBookingRevenueBreakdown(tenantId, prevStart, periodStart),
  ])

  const currentTotal = current.reduce((sum, row) => sum + row.total_amount, 0)
  const previousTotal = previous.reduce((sum, row) => sum + row.total_amount, 0)

  if (previousTotal === 0) return null  // No baseline, skip

  const dropPct = ((previousTotal - currentTotal) / previousTotal) * 100

  if (dropPct >= rule.threshold) {
    return {
      tenantId,
      metric:   rule.metric,
      severity: rule.severity,
      ruleId:   rule.id,
      message:  `Revenue dropped ${dropPct.toFixed(0)}% vs previous ${days}-day period (GH₵${(currentTotal / 100).toFixed(2)} vs GH₵${(previousTotal / 100).toFixed(2)})`,
      details:  { currentTotal, previousTotal, dropPct, windowDays: days },
    }
  }

  return null
}

/** Occupancy below threshold% today */
async function checkOccupancyLow(tenantId: string, rule: any, now: Date, supabase: any): Promise<AnomalyResult | null> {
  const { data: rooms } = await supabase
    .from('rooms')
    .select('status')
    .eq('tenant_id', tenantId)

  if (!rooms || rooms.length === 0) return null

  const occupied     = rooms.filter((r: any) => r.status === 'occupied').length
  const total        = rooms.length
  const occupancyPct = (occupied / total) * 100

  if (occupancyPct < rule.threshold) {
    return {
      tenantId,
      metric:   rule.metric,
      severity: rule.severity,
      ruleId:   rule.id,
      message:  `Occupancy is ${occupancyPct.toFixed(0)}% (${occupied}/${total} rooms) — below ${rule.threshold}% threshold`,
      details:  { occupied, total, occupancyPct, threshold: rule.threshold },
    }
  }

  return null
}

/** No payments recorded in the last N days */
async function checkPaymentDrought(tenantId: string, rule: any, now: Date, _supabase: any): Promise<AnomalyResult | null> {
  const days = rule.window_days ?? 3
  const since = new Date(now.getTime() - days * 86400000).toISOString()

  const receipts = await getBookingReceiptBreakdown(tenantId, since, now.toISOString())
  const count = receipts.reduce((sum, row) => sum + row.transaction_count, 0)

  if ((count ?? 0) === 0) {
    return {
      tenantId,
      metric:   rule.metric,
      severity: rule.severity,
      ruleId:   rule.id,
      message:  `No payments recorded in the last ${days} days — is the system receiving payments?`,
      details:  { windowDays: days },
    }
  }

  return null
}

/** Any single cash payment above threshold amount (pesewas) */
async function checkLargeCashPayment(tenantId: string, rule: any, now: Date, supabase: any): Promise<AnomalyResult | null> {
  const hours = rule.window_days ? rule.window_days * 24 : 24
  const since = new Date(now.getTime() - hours * 3600000).toISOString()
  const threshold = rule.threshold ?? 50000 // 500 GHS default

  const [{ data: room }, { data: folio }, { data: deposits }] = await Promise.all([
    supabase
      .from('booking_payments')
      .select('amount, paid_at')
      .eq('tenant_id', tenantId)
      .eq('method', 'cash')
      .eq('status', 'success')
      .gte('paid_at', since)
      .gt('amount', threshold)
      .order('amount', { ascending: false })
      .limit(1),
    supabase
      .from('booking_charges')
      .select('amount, updated_at')
      .eq('tenant_id', tenantId)
      .eq('payment_method', 'cash')
      .eq('paid', true)
      .gte('updated_at', since)
      .gt('amount', threshold)
      .order('amount', { ascending: false })
      .limit(1),
    supabase
      .from('damage_deposits')
      .select('amount, collected_at')
      .eq('tenant_id', tenantId)
      .eq('method', 'cash')
      .gte('collected_at', since)
      .gt('amount', threshold)
      .order('amount', { ascending: false })
      .limit(1),
  ])

  const candidates = [
    room?.[0] && { amount: room[0].amount, occurredAt: room[0].paid_at, source: 'room payment' },
    folio?.[0] && { amount: folio[0].amount, occurredAt: folio[0].updated_at, source: 'folio receipt' },
    deposits?.[0] && { amount: deposits[0].amount, occurredAt: deposits[0].collected_at, source: 'security deposit' },
  ].filter(Boolean) as { amount: number; occurredAt: string; source: string }[]
  candidates.sort((a, b) => b.amount - a.amount)

  if (candidates.length > 0) {
    const largest = candidates[0]
    return {
      tenantId,
      metric:   rule.metric,
      severity: rule.severity,
      ruleId:   rule.id,
      message:  `Large cash ${largest.source}: GH₵${(largest.amount / 100).toFixed(2)} — please verify`,
      details:  { amount: largest.amount, occurredAt: largest.occurredAt, source: largest.source, threshold },
    }
  }
  return null
}

/** Bookings with discounts above threshold % */
async function checkHighDiscount(tenantId: string, rule: any, now: Date, supabase: any): Promise<AnomalyResult | null> {
  const hours = rule.window_days ? rule.window_days * 24 : 24
  const since = new Date(now.getTime() - hours * 3600000).toISOString()
  const threshold = rule.threshold ?? 20 // 20% default

  const { data } = await supabase
    .from('bookings')
    .select('id, booking_ref, final_amount, discount_amount, discount_reason')
    .eq('tenant_id', tenantId)
    .gt('discount_amount', 0)
    .gte('created_at', since)

  const flagged = (data ?? []).filter((b: any) => {
    const originalAmount = b.final_amount + b.discount_amount
    const discPct = originalAmount > 0 ? (b.discount_amount / originalAmount) * 100 : 0
    return discPct >= threshold
  })

  if (flagged.length > 0) {
    const b = flagged[0]
    const originalAmount = b.final_amount + b.discount_amount
    const discPct = (b.discount_amount / originalAmount) * 100
    return {
      tenantId,
      metric:   rule.metric,
      severity: rule.severity,
      ruleId:   rule.id,
      message:  `${b.booking_ref}: ${discPct.toFixed(0)}% discount (GH₵${(b.discount_amount / 100).toFixed(2)}) — ${b.discount_reason ?? 'no reason given'}`,
      details:  { bookingRef: b.booking_ref, discountPct: discPct, amount: b.discount_amount },
    }
  }
  return null
}

/** Flagged shift close-out discrepancies */
async function checkShiftDiscrepancy(tenantId: string, rule: any, now: Date, supabase: any): Promise<AnomalyResult | null> {
  const days = rule.window_days ?? 1
  const since = new Date(now.getTime() - days * 86400000).toISOString()

  try {
    const { data } = await supabase
      .from('shift_closeouts')
      .select('id, staff_id, system_cash, declared_cash, discrepancy, shift_date')
      .eq('tenant_id', tenantId)
      .eq('status', 'flagged')
      .gte('created_at', since)

    if (data && data.length > 0) {
      const worst = data.sort((a: any, b: any) => Math.abs(b.discrepancy) - Math.abs(a.discrepancy))[0]
      return {
        tenantId,
        metric:   rule.metric,
        severity: rule.severity,
        ruleId:   rule.id,
        message:  `Cash discrepancy: GH₵${(Math.abs(worst.discrepancy) / 100).toFixed(2)} on ${worst.shift_date} — ${data.length} flagged close-out(s)`,
        details:  { count: data.length, worstDiscrepancy: worst.discrepancy },
      }
    }
  } catch {
    // Table might not exist yet
  }
  return null
}

/** How long one rule stays quiet after it alerts, so a lasting problem isn't re-sent every check. */
export const ALERT_QUIET_HOURS = 24

/**
 * Leave out anomalies whose rule already alerted in the quiet window.
 * Pure, so it can be tested without a database.
 */
export function withoutRecentlyAlerted(
  anomalies: AnomalyResult[],
  recentRuleIds: Iterable<string>,
): AnomalyResult[] {
  const recent = new Set(recentRuleIds)
  return anomalies.filter((a) => !recent.has(a.ruleId))
}

/**
 * Persist detected anomalies to the alerts table, skipping any rule that
 * alerted in the last ALERT_QUIET_HOURS. Returns the ones actually saved,
 * which are the only ones to notify about.
 */
export async function saveAnomalyAlerts(
  anomalies: AnomalyResult[],
  now: Date = new Date(),
): Promise<AnomalyResult[]> {
  if (anomalies.length === 0) return []
  const supabase = createAdminClient()
  const tenantId = anomalies[0].tenantId
  const since = new Date(now.getTime() - ALERT_QUIET_HOURS * 3_600_000).toISOString()

  const { data: recent } = await (supabase as any)
    .from('anomaly_alerts')
    .select('rule_id')
    .eq('tenant_id', tenantId)
    .in('rule_id', anomalies.map((a) => a.ruleId))
    .gte('created_at', since)

  const fresh = withoutRecentlyAlerted(
    anomalies.filter((a) => a.tenantId === tenantId),
    ((recent ?? []) as { rule_id: string | null }[]).map((r) => r.rule_id).filter((id): id is string => !!id),
  )
  if (fresh.length === 0) return []

  const { error } = await (supabase as any).from('anomaly_alerts').insert(
    fresh.map(a => ({
      tenant_id: a.tenantId,
      rule_id:   a.ruleId,
      metric:    a.metric,
      severity:  a.severity,
      message:   a.message,
      details:   a.details,
    }))
  )
  if (error) throw new Error(`anomaly alerts: ${error.message}`)
  return fresh
}

/** The owner text message for newly saved alerts. Plain text, no emoji (they cost extra SMS parts). */
export function anomalySmsBody(propertyName: string, alerts: AnomalyResult[]): string | null {
  const criticals = alerts.filter((a) => a.severity === 'critical')
  const warnings  = alerts.filter((a) => a.severity === 'warning')
  if (criticals.length === 0 && warnings.length === 0) return null
  const lines = [
    `Unusual activity at ${propertyName}:`,
    ...criticals.map((a) => `Urgent: ${a.message}`),
    ...warnings.map((a)  => `Check: ${a.message}`),
    'Open Beddilo for details.',
  ]
  return lines.join('\n').slice(0, 459) // at most 3 SMS parts
}

/**
 * Check every active property that has rules switched on. Called every
 * 15 minutes from the every-minute job (migration 161), and by hand from
 * /api/cron/anomaly-check.
 */
export async function runAnomalyChecks(
  { now = new Date() }: { now?: Date } = {},
): Promise<{ checked: number; alerts: number }> {
  const supabase = createAdminClient()

  const { data: ruleRows } = await (supabase as any)
    .from('anomaly_rules')
    .select('tenant_id')
    .eq('is_enabled', true)
  const tenantIds = Array.from(new Set(((ruleRows ?? []) as { tenant_id: string }[]).map((r) => r.tenant_id)))
  if (tenantIds.length === 0) return { checked: 0, alerts: 0 }

  const { data: tenants } = await supabase
    .from('tenants')
    .select('id, name, contact_phone')
    .eq('is_active', true)
    .in('id', tenantIds)

  const { sendPushToTenant } = await import('@/lib/push')
  const { sendBulkSms } = await import('@/lib/sms')

  let alerts = 0
  for (const tenant of tenants ?? []) {
    try {
      const fresh = await saveAnomalyAlerts(await detectAnomalies(tenant.id), now)
      if (fresh.length === 0) continue
      alerts += fresh.length

      const urgent = fresh.filter((a) => a.severity === 'critical' || a.severity === 'warning')
      if (urgent.length === 0) continue
      const top = urgent.find((a) => a.severity === 'critical') ?? urgent[0]

      sendPushToTenant(tenant.id, {
        title: `${urgent.length} unusual ${urgent.length === 1 ? 'thing' : 'things'} at ${tenant.name}`,
        body:  top.message + (urgent.length > 1 ? ` (+${urgent.length - 1} more)` : ''),
        url:   '/intelligence/anomalies',
        tag:   `anomaly-${tenant.id}`,
      }).catch(() => {})

      const body = anomalySmsBody(tenant.name, fresh)
      if (tenant.contact_phone && body) {
        await sendBulkSms([tenant.contact_phone], body)
        await (supabase as any)
          .from('anomaly_alerts')
          .update({ sms_sent: true, sms_sent_at: now.toISOString() })
          .eq('tenant_id', tenant.id)
          .in('rule_id', fresh.map((a) => a.ruleId))
          .eq('sms_sent', false)
      }
    } catch (err) {
      console.error('[anomaly] check failed', tenant.id, err instanceof Error ? err.message : err)
    }
  }

  return { checked: (tenants ?? []).length, alerts }
}
