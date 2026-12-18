/**
 * One status → tone + label mapping for the whole app (facelift §StatusBadge).
 * <StatusBadge status="checked_in" /> reads from here, so a status looks
 * the same on the dashboard, the list, the detail page and the phone.
 *
 * Tones: success (done, paid, available) · info (confirmed, in progress,
 * sent) · warning (waiting on someone, partial, due) · danger (overdue,
 * failed, out of order, urgent) · neutral (draft, closed, cancelled, past)
 * · brand (the current/active stay).
 *
 * Unknown statuses fall back to neutral with a sentence-cased label.
 */

export type StatusTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral' | 'brand'

export interface StatusDef {
  tone: StatusTone
  label: string
}

const s = (tone: StatusTone, label: string): StatusDef => ({ tone, label })

/** Keyed by `domain:status` for statuses whose meaning differs by domain,
 *  and by plain `status` for everything else. */
export const STATUS_MAP: Record<string, StatusDef> = {
  // Bookings
  enquiry: s('neutral', 'Enquiry'),
  pending: s('warning', 'Pending'),
  pending_payment: s('warning', 'Not paid'),
  confirmed: s('info', 'Confirmed'),
  checked_in: s('success', 'Checked in'),
  checked_out: s('neutral', 'Checked out'),
  cancelled: s('neutral', 'Cancelled'),
  canceled: s('neutral', 'Cancelled'),
  no_show: s('danger', 'No-show'),

  // Payments and invoices
  paid: s('success', 'Paid'),
  partial: s('warning', 'Part paid'),
  partially_paid: s('warning', 'Part paid'),
  unpaid: s('warning', 'Unpaid'),
  overdue: s('danger', 'Overdue'),
  refunded: s('neutral', 'Refunded'),
  refund_required: s('danger', 'Refund needed'),
  disputed: s('danger', 'Disputed'),
  reversed: s('neutral', 'Reversed'),
  void: s('neutral', 'Void'),
  voided: s('neutral', 'Void'),
  draft: s('neutral', 'Draft'),
  sent: s('info', 'Sent'),
  approved: s('info', 'Approved'),
  rejected: s('danger', 'Rejected'),
  failed: s('danger', 'Failed'),
  error: s('danger', 'Error'),
  success: s('success', 'Successful'),
  successful: s('success', 'Successful'),
  filed: s('success', 'Filed'),
  matched: s('success', 'Matched'),
  unmatched: s('warning', 'Unmatched'),
  excluded: s('neutral', 'Excluded'),
  manual: s('info', 'Manual'),
  processing: s('info', 'Processing'),
  scheduled: s('info', 'Scheduled'),
  disposed: s('neutral', 'Disposed'),

  // Rooms
  available: s('success', 'Available'),
  occupied: s('brand', 'Occupied'),
  reserved: s('info', 'Reserved'),
  maintenance: s('warning', 'Maintenance'),
  blocked: s('neutral', 'Blocked'),
  out_of_order: s('danger', 'Out of order'),

  // Housekeeping
  clean: s('success', 'Clean'),
  // One name for a room or task waiting to be cleaned: "Needs cleaning"
  // (not Dirty / To clean / Pending). Stored values are unchanged.
  dirty: s('danger', 'Needs cleaning'),
  cleaning: s('info', 'Cleaning'),
  inspecting: s('warning', 'Inspecting'),
  inspected: s('success', 'Inspected'),

  // Tickets, tasks, maintenance
  open: s('warning', 'Open'),
  in_progress: s('info', 'In progress'),
  on_hold: s('neutral', 'On hold'),
  resolved: s('success', 'Resolved'),
  completed: s('success', 'Completed'),
  done: s('success', 'Done'),
  closed: s('neutral', 'Closed'),
  dismissed: s('neutral', 'Dismissed'),

  // Food orders
  placed: s('warning', 'New'),
  preparing: s('info', 'Preparing'),
  ready: s('success', 'Ready'),
  picked_up: s('neutral', 'Picked up'),

  // Lost and found
  unclaimed: s('warning', 'Unclaimed'),
  claimed: s('success', 'Claimed'),
  donated: s('neutral', 'Donated'),
  lost: s('danger', 'Lost'),

  // People, tenants, subscriptions
  active: s('success', 'Active'),
  inactive: s('neutral', 'Inactive'),
  invited: s('info', 'Invited'),
  suspended: s('danger', 'Suspended'),
  blacklisted: s('danger', 'Blacklisted'),
  trial: s('info', 'Trial'),
  trial_expired: s('warning', 'Trial ended'),
  trialing: s('info', 'Trial'),
  past_due: s('danger', 'Past due'),
  incomplete: s('warning', 'Incomplete'),
  paused: s('neutral', 'Paused'),
  archived: s('neutral', 'Archived'),
  expired: s('neutral', 'Expired'),
  verified: s('success', 'Verified'),
  unverified: s('warning', 'Not verified'),
  live: s('success', 'Live'),
  hidden: s('neutral', 'Hidden'),
  listed: s('success', 'Listed'),
  unlisted: s('neutral', 'Not listed'),

  // Waiting list
  waiting: s('warning', 'Waiting'),
  offered: s('info', 'Offered'),
  converted: s('success', 'Booked'),

  // Severity
  info: s('info', 'Info'),
  warning: s('warning', 'Warning'),
  critical: s('danger', 'Critical'),
  ok: s('success', 'OK'),

  // Assets, keys, lost property, laundry, deposits, security, approvals
  issued: s('info', 'Issued'),
  returned: s('success', 'Returned'),
  damaged: s('danger', 'Damaged'),
  flagged: s('warning', 'Flagged'),
  submitted: s('info', 'Submitted'),
  skipped: s('neutral', 'Skipped'),
  banned: s('danger', 'Banned'),
  investigating: s('warning', 'Investigating'),
  notified: s('info', 'Notified'),
  pending_pickup: s('warning', 'Awaiting pickup'),
  washing: s('info', 'Washing'),
  held: s('warning', 'Held'),
  forfeited: s('danger', 'Forfeited'),
  partial_refund: s('warning', 'Part refunded'),
  waived: s('neutral', 'Waived'),

  // Domain-specific overrides
  'accounting:open': s('info', 'Open'),
  'accounting:closed': s('success', 'Closed'),
  'period:open': s('info', 'Open'),
  'period:closed': s('success', 'Closed'),
  'period:locked': s('neutral', 'Locked'),

  // Staff attendance (domain="attendance")
  'attendance:present': s('success', 'Present'),
  'attendance:absent': s('danger', 'Absent'),
  'attendance:late': s('warning', 'Late'),
  'attendance:half_day': s('warning', 'Half day'),
  'attendance:leave': s('info', 'On leave'),
  'attendance:on_leave': s('info', 'On leave'),
  'attendance:sick': s('info', 'Sick'),
  'attendance:holiday': s('neutral', 'Holiday'),
  'housekeeping:pending': s('warning', 'Needs cleaning'),
  'asset:maintenance': s('warning', 'In repair'),
  'asset:active': s('success', 'In use'),
}

export type PriorityLevel = 'urgent' | 'high' | 'medium' | 'normal' | 'low'

export const PRIORITY_MAP: Record<PriorityLevel, StatusDef & { bars: number }> = {
  urgent: { tone: 'danger', label: 'Urgent', bars: 3 },
  high: { tone: 'warning', label: 'High', bars: 3 },
  // Stored as 'medium' in places; people see one word for the middle level
  medium: { tone: 'neutral', label: 'Normal', bars: 2 },
  normal: { tone: 'neutral', label: 'Normal', bars: 2 },
  low: { tone: 'neutral', label: 'Low', bars: 1 },
}

export function humanizeStatus(status: string): string {
  const t = status.replace(/[_-]+/g, ' ').trim().toLowerCase()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export function getStatus(status: string | null | undefined, domain?: string): StatusDef {
  if (!status) return s('neutral', '—')
  const key = status.toLowerCase()
  return (domain && STATUS_MAP[`${domain}:${key}`]) || STATUS_MAP[key] || s('neutral', humanizeStatus(status))
}
