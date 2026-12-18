import { createAdminClient } from '@/lib/supabase/admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { ARRIVAL_STATUSES } from '@/lib/bookings/arrivals'
import {
  calculateInvoiceFinancials,
  getBookingFinancialSummary,
  getBookingRevenueBreakdown,
} from '@/lib/data/booking-finance'

/* ── Live KPI strip ───────────────────────────────────────────────── */

export async function getIntelligenceKpis() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return { total: 0, occupied: 0, available: 0, occupancyPct: 0, todayRevenue: 0, overdueCount: 0 }

  const supabase = createAdminClient()
  const today    = new Date().toISOString().slice(0, 10)
  const dayStart = new Date(`${today}T00:00:00.000Z`)
  const dayEnd = new Date(dayStart)
  dayEnd.setUTCDate(dayEnd.getUTCDate() + 1)

  const [rooms, todayReceipts, financialSummary] = await Promise.all([
    supabase.from('rooms').select('status').eq('tenant_id', tenantId),
    getBookingRevenueBreakdown(tenantId, dayStart, dayEnd),
    getBookingFinancialSummary(tenantId),
  ])

  const allRooms  = rooms.data ?? []
  const total     = allRooms.length
  const occupied  = allRooms.filter((r) => r.status === 'occupied').length
  const available = allRooms.filter((r) => r.status === 'available').length

  const todayRevenue = todayReceipts.reduce((sum, row) => sum + row.total_amount, 0)

  return {
    total,
    occupied,
    available,
    occupancyPct: total > 0 ? Math.round((occupied / total) * 100) : 0,
    todayRevenue,
    overdueCount: financialSummary.overdue_count,
  }
}

/* ── Activity feed from audit_log ─────────────────────────────────── */

export async function getActivityFeed(limit = 40) {
  const tenantId = await getServerTenantId()
  if (!tenantId) return []

  const supabase = createAdminClient()

  const { data } = await supabase
    .from('audit_log')
    .select('id, action, entity_type, entity_id, description, actor_name, actor_role, occurred_at, new_values')
    .eq('tenant_id', tenantId)
    .order('occurred_at', { ascending: false })
    .limit(limit)

  return data ?? []
}

/* ── Anomaly alerts (computed from live data) ─────────────────────── */

export async function getAnomalyAlerts() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return []

  const supabase = createAdminClient()
  const today    = new Date().toISOString().slice(0, 10)
  const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()

  const [stale, overdue, outOfOrder, dirtyRooms] = await Promise.all([
    // Stale reservations: confirmed, unpaid, no action in 48h
    supabase
      .from('bookings')
      .select(`
        id, booking_ref, created_at, check_in_date,
        occupant:occupants(first_name, last_name),
        room:rooms(room_number)
      `)
      .eq('tenant_id', tenantId)
      .eq('status', 'confirmed')
      .eq('payment_status', 'unpaid')
      .lt('created_at', fortyEightHoursAgo)
      .order('created_at', { ascending: true })
      .limit(10),

    // Overdue rent: active, past check-in, unpaid/partial
    supabase
      .from('bookings')
      .select(`
        id, booking_ref, check_in_date, final_amount, paid_amount,
        booking_charges(amount, paid),
        booking_payments(amount, method, status),
        occupant:occupants(first_name, last_name),
        room:rooms(room_number)
      `)
      .eq('tenant_id', tenantId)
      .lt('check_in_date', today)
      .in('status', ['confirmed', 'checked_in'])
      .order('check_in_date', { ascending: true })
      .limit(50),

    // Out-of-order rooms
    supabase
      .from('rooms')
      .select('id, room_number, block, floor')
      .eq('tenant_id', tenantId)
      .eq('housekeeping_status', 'out_of_order')
      .limit(10),

    // Dirty rooms (not being cleaned)
    supabase
      .from('rooms')
      .select('id, room_number, block, status')
      .eq('tenant_id', tenantId)
      .eq('housekeeping_status', 'dirty')
      .limit(10),
  ])

  const alerts: {
    id: string
    severity: 'critical' | 'warning' | 'info'
    type: string
    title: string
    detail: string
    link?: string
  }[] = []

  for (const b of stale.data ?? []) {
    const occ  = Array.isArray(b.occupant) ? b.occupant[0] : b.occupant
    const room = Array.isArray(b.room)     ? b.room[0]     : b.room
    const hrs  = Math.floor((Date.now() - new Date(b.created_at).getTime()) / 3_600_000)
    alerts.push({
      id:       `stale-${b.id}`,
      severity: 'warning',
      type:     'Stale Reservation',
      title:    `${occ?.first_name ?? ''} ${occ?.last_name ?? ''} — no payment in ${hrs}h`,
      detail:   `Booking ${b.booking_ref} · Room ${room?.room_number ?? '—'} · Check-in ${b.check_in_date}`,
      link:     `/bookings/${b.id}`,
    })
  }

  for (const b of overdue.data ?? []) {
    const occ     = Array.isArray(b.occupant) ? b.occupant[0] : b.occupant
    const room    = Array.isArray(b.room)     ? b.room[0]     : b.room
    const balance = calculateInvoiceFinancials(b).outstanding
    if (balance <= 0) continue
    const days    = Math.floor((Date.now() - new Date(b.check_in_date).getTime()) / 86_400_000)
    const name    = `${occ?.first_name ?? ''} ${occ?.last_name ?? ''}`
    // A bank transfer the guest has sent but staff haven't approved yet is
    // not overdue money; it used to be flagged critical all the same.
    const awaiting = pendingBankDraftTotal((b as any).booking_payments)
    const stillDue = balance - awaiting
    if (stillDue <= 0) {
      alerts.push({
        id:       `draft-${b.id}`,
        severity: 'info',
        type:     'Bank Transfer to Approve',
        title:    `${name} — GH₵${(awaiting / 100).toFixed(2)} bank transfer waiting for approval`,
        detail:   `Room ${room?.room_number ?? '—'} · covers what is owed once approved`,
        link:     `/bookings/${b.id}`,
      })
      continue
    }
    alerts.push({
      id:       `overdue-${b.id}`,
      severity: days > 14 ? 'critical' : 'warning',
      type:     'Overdue Rent',
      title:    `${name} — GH₵${(stillDue / 100).toFixed(2)} unpaid`,
      detail:   `Room ${room?.room_number ?? '—'} · ${days} day${days !== 1 ? 's' : ''} since check-in`
        + (awaiting > 0 ? ` · GH₵${(awaiting / 100).toFixed(2)} bank transfer waiting for approval` : ''),
      link:     `/bookings/${b.id}`,
    })
  }

  for (const r of outOfOrder.data ?? []) {
    alerts.push({
      id:       `oor-${r.id}`,
      severity: 'critical',
      type:     'Out of Order',
      title:    `Room ${r.room_number} is out of order`,
      detail:   [r.block ? `Block ${r.block}` : null, r.floor != null ? `Floor ${r.floor}` : null]
                  .filter(Boolean).join(' · ') || 'Requires maintenance before use',
      link:     `/housekeeping`,
    })
  }

  for (const r of dirtyRooms.data ?? []) {
    alerts.push({
      id:       `dirty-${r.id}`,
      severity: 'info',
      type:     'Needs Cleaning',
      title:    `Room ${r.room_number} is dirty`,
      detail:   r.status === 'available'
        ? 'Available room awaiting housekeeping'
        : 'Occupied room marked dirty — schedule cleaning',
      link:     `/housekeeping`,
    })
  }

  // Sort: critical first, then warning, then info
  const order = { critical: 0, warning: 1, info: 2 }
  alerts.sort((a, b) => order[a.severity] - order[b.severity])

  return alerts
}

/* ── 30-day cash flow forecast ────────────────────────────────────── */

export async function getCashFlowForecast() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return []

  const supabase = createAdminClient()
  const today    = new Date().toISOString().slice(0, 10)
  const in30     = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)

  const { data } = await supabase
    .from('bookings')
    .select(`
      id, booking_ref, check_in_date, check_out_date,
      final_amount, paid_amount, payment_status, status,
      booking_charges(amount, paid),
      occupant:occupants(first_name, last_name),
      room:rooms(room_number)
    `)
    .eq('tenant_id', tenantId)
    .gte('check_in_date', today)
    .lte('check_in_date', in30)
    // Shared arrivals rule (daily report, dashboard, front desk).
    .in('status', [...ARRIVAL_STATUSES])
    .order('check_in_date', { ascending: true })
    .limit(30)

  return (data ?? []).map((b) => {
    const occupant = Array.isArray(b.occupant) ? b.occupant[0] : b.occupant
    const room     = Array.isArray(b.room)     ? b.room[0]     : b.room
    const financials = calculateInvoiceFinancials(b)
    return {
      ...b,
      occupant,
      room,
      balance: financials.outstanding,
      invoiceTotal: financials.invoiceTotal,
      invoiceReceived: financials.invoiceReceived,
      invoicePaymentStatus: financials.paymentStatus,
    }
  })
}

/** Bank transfers (drafts) sent by the guest and still waiting for staff approval. */
export function pendingBankDraftTotal(
  payments: { amount: number; method: string; status: string }[] | null | undefined,
): number {
  return (payments ?? [])
    .filter((p) => p.method === 'bank_draft' && p.status === 'pending')
    .reduce((sum, p) => sum + Number(p.amount ?? 0), 0)
}
