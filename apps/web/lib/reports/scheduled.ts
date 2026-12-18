import { adminAlertHtml, sendEmail } from '@/lib/email'
import { createAdminClient } from '@/lib/supabase/admin'
import { createTenantAdminClient } from '@/lib/supabase/tenant-admin'
import { buildExport, EXPORT_ENTITIES, type ExportEntity } from '@/lib/reports/export-csv'
import { computeNextRun, reportPeriod, type ReportFrequency } from '@/lib/reports/schedule-time'

/**
 * Sends scheduled reports that are due (Reports → Scheduled reports).
 *
 * Called from the every-minute job (/api/cron/webhook-deliveries) whenever
 * private.invoke_webhook_deliveries() sees a schedule past its next_run_at
 * (migration 161), and by hand from /api/report-schedules/run.
 *
 * Each schedule is claimed by moving next_run_at forward only if it still
 * holds the value we read, so two overlapping runs never send the same
 * report twice. A failed send waits for the next period rather than
 * retrying every minute.
 */

const LABELS: Record<ExportEntity, string> = {
  bookings:    'Bookings',
  occupants:   'Guests',
  payments:    'Payments',
  maintenance: 'Maintenance',
  expenses:    'Expenses',
}

const FREQUENCY_WORD: Record<ReportFrequency, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
}

function shortDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  })
}

export async function runDueReportSchedules(
  { limit = 3, now = new Date() }: { limit?: number; now?: Date } = {},
): Promise<{ sent: number; failed: number }> {
  const admin = createAdminClient()

  // Cross-tenant on purpose: this is the scheduler. Each report is then
  // built with a client locked to its own property.
  const { data: due, error } = await (admin as any)
    .from('report_schedules')
    .select('id, tenant_id, name, report_type, frequency, day_of_week, day_of_month, recipients, next_run_at, tenants(name, primary_color, logo_url, is_active)')
    .eq('is_active', true)
    .lte('next_run_at', now.toISOString())
    .order('next_run_at', { ascending: true })
    .limit(limit)
  if (error) throw new Error(`report schedules: ${error.message}`)

  let sent = 0
  let failed = 0

  for (const s of (due ?? []) as any[]) {
    const frequency = s.frequency as ReportFrequency
    const next = computeNextRun(frequency, s.day_of_week, s.day_of_month, now)

    // Claim it. Zero rows back means another run got there first.
    const { data: claimed } = await (admin as any)
      .from('report_schedules')
      .update({ next_run_at: next.toISOString() })
      .eq('id', s.id)
      .eq('tenant_id', s.tenant_id)
      .eq('next_run_at', s.next_run_at)
      .select('id')
    if (!claimed?.length) continue

    const tenant = Array.isArray(s.tenants) ? s.tenants[0] : s.tenants
    const recipients = ((s.recipients ?? []) as string[]).filter(Boolean)
    if (!tenant?.is_active || !recipients.length || !(EXPORT_ENTITIES as readonly string[]).includes(s.report_type)) {
      continue
    }

    try {
      const entity = s.report_type as ExportEntity
      const period = reportPeriod(frequency, now)
      const scoped = createTenantAdminClient(s.tenant_id)
      const { rows, csv } = await buildExport(scoped as any, s.tenant_id, entity, { ...period, forEmail: true })

      const periodText = entity === 'occupants'
        ? `Everyone on record on ${shortDate(period.to)}`
        : `${shortDate(period.from)} to ${shortDate(period.to)}`
      const filename = `${entity}-${period.to}.csv`

      const html = adminAlertHtml({
        hostelName:   tenant.name,
        primaryColor: tenant.primary_color || '#173B42',
        logoUrl:      tenant.logo_url,
        title:        s.name || `${FREQUENCY_WORD[frequency]} ${LABELS[entity].toLowerCase()} report`,
        lines: [
          { label: 'Report', value: LABELS[entity] },
          { label: 'Period', value: periodText },
          { label: 'Rows', value: rows.length ? `${rows.length} (attached as ${filename})` : 'Nothing in this period' },
        ],
      })

      const result = await sendEmail({
        to: recipients,
        subject: `${FREQUENCY_WORD[frequency]} ${LABELS[entity].toLowerCase()} report – ${tenant.name}`,
        html,
        senderName: tenant.name,
        ...(rows.length
          ? { attachments: [{ name: filename, content: Buffer.from('\uFEFF' + csv, 'utf8').toString('base64') }] }
          : {}),
      })
      if (!result.ok) throw new Error(result.error ?? 'email not accepted')

      await (admin as any)
        .from('report_schedules')
        .update({ last_sent_at: now.toISOString() })
        .eq('id', s.id)
        .eq('tenant_id', s.tenant_id)
      sent++
    } catch (err) {
      failed++
      console.error('[reports] scheduled report failed', s.id, err instanceof Error ? err.message : err)
    }
  }

  return { sent, failed }
}
