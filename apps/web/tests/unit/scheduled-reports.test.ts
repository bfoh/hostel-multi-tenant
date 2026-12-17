/**
 * Scheduled reports: a due schedule is claimed once, emailed with the CSV
 * attached, and moved to its next send time; a schedule another run
 * already claimed, or one for an inactive property, is not sent.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const emails: any[] = []
let due: any[] = []
let claimRows: { id: string }[] = []
const updates: Record<string, unknown>[] = []
const exportCalls: any[] = []

function builder(result: () => unknown) {
  const q: any = {}
  for (const m of ['select', 'eq', 'lte', 'order', 'limit', 'in']) q[m] = () => q
  q.then = (res: any, rej: any) => Promise.resolve(result()).then(res, rej)
  return q
}

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => {
      const q = builder(() => ({ data: due, error: null }))
      q.update = (values: Record<string, unknown>) => {
        updates.push(values)
        return builder(() => ({ data: 'next_run_at' in values ? claimRows : null, error: null }))
      }
      return q
    },
  }),
}))
vi.mock('@/lib/supabase/tenant-admin', () => ({ createTenantAdminClient: (id: string) => ({ scopedTo: id }) }))
vi.mock('@/lib/reports/export-csv', () => ({
  EXPORT_ENTITIES: ['bookings', 'occupants', 'payments', 'maintenance', 'expenses'],
  buildExport: async (client: any, tenantId: string, entity: string, opts: any) => {
    exportCalls.push({ client, tenantId, entity, opts })
    return { rows: [{ a: 1 }, { a: 2 }], csv: 'a\n1\n2', filename: 'x.csv' }
  },
}))
vi.mock('@/lib/email', () => ({
  adminAlertHtml: (o: any) => `<p>${o.title}</p>`,
  sendEmail: async (p: any) => { emails.push(p); return { ok: true } },
}))

import { runDueReportSchedules } from '@/lib/reports/scheduled'

const now = new Date('2026-12-21T06:00:30Z') // a Monday

function schedule(over: Record<string, unknown> = {}) {
  return {
    id: 's1', tenant_id: 't1', name: 'Weekly bookings', report_type: 'bookings', frequency: 'weekly',
    day_of_week: 1, day_of_month: null, recipients: ['owner@example.com'],
    next_run_at: '2026-12-21T06:00:00+00:00',
    tenants: { name: 'Acacia Court', primary_color: null, logo_url: null, is_active: true },
    ...over,
  }
}

beforeEach(() => {
  emails.length = 0; updates.length = 0; exportCalls.length = 0
  due = [schedule()]; claimRows = [{ id: 's1' }]
})

describe('runDueReportSchedules', () => {
  it('emails a due report with the CSV and moves it to next week', async () => {
    expect(await runDueReportSchedules({ now })).toEqual({ sent: 1, failed: 0 })
    expect(updates[0]).toEqual({ next_run_at: '2026-12-28T06:00:00.000Z' })
    expect(exportCalls[0]).toMatchObject({
      client: { scopedTo: 't1' }, tenantId: 't1', entity: 'bookings',
      opts: { from: '2026-12-14', to: '2026-12-21', forEmail: true },
    })
    expect(emails).toHaveLength(1)
    expect(emails[0].to).toEqual(['owner@example.com'])
    expect(emails[0].senderName).toBe('Acacia Court')
    expect(emails[0].attachments[0].name).toBe('bookings-2026-12-21.csv')
    expect(Buffer.from(emails[0].attachments[0].content, 'base64').toString('utf8')).toBe('\uFEFFa\n1\n2')
    expect(updates[1]).toEqual({ last_sent_at: now.toISOString() })
  })

  it('does not send when another run already claimed it', async () => {
    claimRows = []
    expect(await runDueReportSchedules({ now })).toEqual({ sent: 0, failed: 0 })
    expect(emails).toHaveLength(0)
  })

  it('does not send for an inactive property or with no recipients', async () => {
    due = [
      schedule({ tenants: { name: 'Closed', is_active: false } }),
      schedule({ id: 's2', recipients: [] }),
    ]
    claimRows = [{ id: 'x' }]
    expect(await runDueReportSchedules({ now })).toEqual({ sent: 0, failed: 0 })
    expect(emails).toHaveLength(0)
  })
})
