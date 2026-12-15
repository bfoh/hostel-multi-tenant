/**
 * Arkesel SMS service — server-side only.
 * Gracefully no-ops when ARKESEL_API_KEY is not set.
 *
 * When `tenantId` is passed, message bodies are pulled from the
 * `notification_templates` table (with baked-in fallback) via render.ts.
 */

import { renderNotification, renderTemplate } from '@/lib/notifications/render'
import type { EventType } from '@/lib/notifications/defaults'

const ARKESEL_BASE = 'https://sms.arkesel.com/api/v2/sms/send'

function isEnabled() {
  return !!process.env.ARKESEL_API_KEY
}

export function formatPhone(phone: string): string {
  // Normalise to international format for Ghana: 0244... → 233244...
  const digits = phone.replace(/\D/g, '')
  if (digits.startsWith('0') && digits.length === 10) return `233${digits.slice(1)}`
  if (digits.startsWith('233')) return digits
  return digits
}

async function send(to: string | string[], message: string): Promise<void> {
  if (!isEnabled()) {
    console.info('[SMS] ARKESEL_API_KEY not set — skipping SMS to', to)
    return
  }

  const recipients = (Array.isArray(to) ? to : [to]).map(formatPhone)

  const res = await fetch(ARKESEL_BASE, {
    method: 'POST',
    headers: {
      'api-key': process.env.ARKESEL_API_KEY!,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: process.env.ARKESEL_SENDER_ID || 'GH Hostels',
      message,
      recipients,
    }),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    console.error('[SMS] Arkesel error:', res.status, text)
    // Don't throw — SMS failure should never block the main operation
  }
}

/**
 * Public entry point for ad hoc bulk sends (e.g. marketing campaigns) that
 * don't map to a specific transactional EventType template. Arkesel
 * accepts the whole recipient list in one request.
 */
export async function sendBulkSms(recipients: string[], message: string): Promise<void> {
  return send(recipients, message)
}

/**
 * Resolve the SMS body for an event. Uses the tenant template when `tenantId`
 * is provided; otherwise renders the hardcoded fallback directly.
 */
async function resolveSmsBody(
  event: EventType,
  fallback: string,
  vars: Record<string, string | number>,
  tenantId?: string
): Promise<string> {
  if (tenantId) {
    const rendered = await renderNotification(tenantId, event, 'sms', vars)
    if (rendered) return rendered.body
  }
  return renderTemplate(fallback, vars)
}

/** Append the rate-your-stay link to a checkout message, once. */
export function withReviewLink(message: string, reviewUrl?: string): string {
  if (!reviewUrl || message.includes(reviewUrl)) return message
  return `${message.trimEnd()} How was your stay? Rate it in a minute: ${reviewUrl}`
}

/**
 * The daily review request (app/api/cron/review-requests). Fixed wording,
 * not a property template: some of these guests were never formally
 * checked out, so "you've checked out" would be wrong.
 */
export function reviewRequestMessage(params: { firstName: string; hostelName: string; reviewUrl: string }): string {
  const hi = params.firstName.trim() ? `Hi ${params.firstName.trim()}, ` : 'Hi, '
  return `${hi}thanks for staying at ${params.hostelName}. How was it? Rate your stay in a minute: ${params.reviewUrl}`
}

export async function sendReviewRequestSms(params: { phone: string; firstName: string; hostelName: string; reviewUrl: string }) {
  await send(params.phone, reviewRequestMessage(params))
}

/* ── Typed message templates ─────────────────────────────────────── */

export async function sendBookingConfirmation(params: {
  phone: string
  firstName: string
  bookingRef: string
  roomNumber: string
  checkInDate: string
  hostelName: string
  tenantId?: string
  amount?: string
}) {
  const fallback =
    'Hi {{first_name}}, your booking at {{hostel_name}} is confirmed! ' +
    'Ref: {{booking_ref}} Room: {{room_number}} Check-in: {{check_in_date}}. ' +
    'Keep this message as reference.'

  const msg = await resolveSmsBody(
    'booking_confirmed',
    fallback,
    {
      first_name: params.firstName,
      booking_ref: params.bookingRef,
      room_number: params.roomNumber,
      check_in_date: params.checkInDate,
      hostel_name: params.hostelName,
      amount: params.amount ?? '',
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendPaymentReceipt(params: {
  phone: string
  firstName: string
  amountGHS: string
  method: string
  bookingRef: string
  balance: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Payment received — {{hostel_name}}. Hi {{first_name}}, we received {{amount}} ' +
    'via {{method}} for booking {{booking_ref}}. Balance: {{balance}}.'

  const msg = await resolveSmsBody(
    'payment_received',
    fallback,
    {
      first_name: params.firstName,
      amount: params.amountGHS,
      method: params.method,
      booking_ref: params.bookingRef,
      balance: params.balance,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendWalkinReceipt(params: {
  phone: string
  firstName: string
  hostelName: string
  type: 'gym' | 'sports' | 'laundry'
  amountGHS: string
  token: string
  description?: string
  weightKg?: string
  readyAt?: string
  tenantId?: string
}) {
  const event =
    params.type === 'gym'
      ? 'walkin_receipt_gym'
      : params.type === 'sports'
        ? 'walkin_receipt_sports'
        : 'walkin_receipt_laundry'

  const fallback =
    params.type === 'gym'
      ? 'Welcome to {{hostel_name}}! Gym day pass paid · {{amount}}. Entry code: {{token}}. Valid for 24 hours.'
      : params.type === 'sports'
        ? '{{hostel_name}}: {{description}} paid · {{amount}}. Show entry code {{token}} at the counter.'
        : '{{hostel_name}}: Laundry received · {{weight}}kg · {{amount}}. Pickup code {{token}}. Ready by {{ready_at}}.'

  const msg = await resolveSmsBody(
    event,
    fallback,
    {
      first_name: params.firstName,
      hostel_name: params.hostelName,
      amount: params.amountGHS,
      token: params.token,
      description: params.description ?? '',
      weight: params.weightKg ?? '',
      ready_at: params.readyAt ?? '',
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendPaymentLink(params: {
  phone: string
  firstName: string
  bookingRef: string
  amountGHS: string
  url: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Hi {{first_name}}, pay {{amount}} for booking {{booking_ref}} at {{hostel_name}}: ' +
    '{{url}} — Mobile Money, Card or Bank Transfer accepted.'

  const msg = await resolveSmsBody(
    'payment_link',
    fallback,
    {
      first_name: params.firstName,
      amount: params.amountGHS,
      booking_ref: params.bookingRef,
      url: params.url,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendOverdueReminder(params: {
  phone: string
  firstName: string
  balance: string
  daysOverdue: number
  bookingRef: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Rent reminder — {{hostel_name}}. Hi {{first_name}}, your payment of {{amount}} ' +
    'is {{days_remaining}} day(s) overdue. Ref: {{booking_ref}}. Please pay promptly.'

  const msg = await resolveSmsBody(
    'payment_reminder',
    fallback,
    {
      first_name: params.firstName,
      amount: params.balance,
      days_remaining: params.daysOverdue,
      booking_ref: params.bookingRef,
      hostel_name: params.hostelName,
      due_date: '',
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendCheckInReminder(params: {
  phone: string
  firstName: string
  checkInDate: string
  roomNumber: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Check-in reminder — {{hostel_name}}. Hi {{first_name}}, your check-in is on ' +
    '{{check_in_date}}. Room: {{room_number}}. See you then!'

  const msg = await resolveSmsBody(
    'checkin_reminder',
    fallback,
    {
      first_name: params.firstName,
      check_in_date: params.checkInDate,
      room_number: params.roomNumber,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendCheckoutReminder(params: {
  phone: string
  firstName: string
  checkOutDate: string
  bookingRef: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Hi {{first_name}}, your stay at {{hostel_name}} ends on {{check_out_date}} ' +
    '(Ref: {{booking_ref}}). Contact us to renew or arrange checkout.'

  const msg = await resolveSmsBody(
    'checkout_reminder',
    fallback,
    {
      first_name: params.firstName,
      check_out_date: params.checkOutDate,
      booking_ref: params.bookingRef,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendLeaseExpiryReminder(params: {
  phone: string
  firstName: string
  checkOutDate: string
  daysRemaining: number
  bookingRef: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Hi {{first_name}}, your lease at {{hostel_name}} expires in {{days_remaining}} days ' +
    '({{check_out_date}}). Ref: {{booking_ref}}. Contact us to renew.'

  const msg = await resolveSmsBody(
    'lease_expiry_reminder',
    fallback,
    {
      first_name: params.firstName,
      check_out_date: params.checkOutDate,
      days_remaining: params.daysRemaining,
      booking_ref: params.bookingRef,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendCheckedInSms(params: {
  phone: string
  firstName: string
  roomNumber: string
  bookingRef: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    "Hi {{first_name}}, you're checked in at {{hostel_name}}! Room: {{room_number}}. " +
    'Ref: {{booking_ref}}. Have a great stay.'

  const msg = await resolveSmsBody(
    'checked_in',
    fallback,
    {
      first_name: params.firstName,
      room_number: params.roomNumber,
      booking_ref: params.bookingRef,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendCheckedOutSms(params: {
  phone: string
  firstName: string
  bookingRef: string
  hostelName: string
  tenantId?: string
  /** Link to rate the stay (the guest portal's review form). */
  reviewUrl?: string
}) {
  const fallback =
    "Hi {{first_name}}, you've checked out of {{hostel_name}}. Ref: {{booking_ref}}. " +
    'Thank you for staying with us — safe travels!'

  const msg = await resolveSmsBody(
    'checked_out',
    fallback,
    {
      first_name: params.firstName,
      booking_ref: params.bookingRef,
      hostel_name: params.hostelName,
      review_url: params.reviewUrl ?? '',
    },
    params.tenantId
  )

  // SMS reaches every guest (email is optional at booking), so the review
  // link rides on it, after the property's own wording unless a custom
  // template already placed {{review_url}}.
  await send(params.phone, withReviewLink(msg, params.reviewUrl))
}

/**
 * Single consolidated admin/owner alert covering every booking-lifecycle
 * event (new booking, payment, check-in, check-out, cancellation) — one
 * function + one customizable template rather than five near-identical
 * ones, since there's no existing per-event admin-SMS convention to match.
 */
export async function sendAdminBookingAlert(params: {
  phone: string
  hostelName: string
  eventLine: string
  tenantId?: string
}) {
  const fallback = '{{hostel_name}}: {{event_line}}'

  const msg = await resolveSmsBody(
    'admin_booking_alert',
    fallback,
    {
      hostel_name: params.hostelName,
      event_line: params.eventLine,
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendBookingCancelled(params: {
  phone: string
  firstName: string
  bookingRef: string
  hostelName: string
  reason?: string
  hasPayment?: boolean
  tenantId?: string
}) {
  const fallback =
    'Hi {{first_name}}, your booking {{booking_ref}} at {{hostel_name}} has been cancelled. ' +
    '{{reason}} {{next_steps}}'

  const msg = await resolveSmsBody(
    'booking_cancelled',
    fallback,
    {
      first_name: params.firstName,
      booking_ref: params.bookingRef,
      hostel_name: params.hostelName,
      reason: params.reason ? `Reason: ${params.reason}.` : '',
      next_steps: params.hasPayment
        ? 'A payment is recorded; please contact us about refund or next steps.'
        : 'Please contact us if you would still like to book.',
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendStayExtension(params: {
  phone: string
  firstName: string
  bookingRef: string
  checkOutDate: string
  hostelName: string
  amount: string
  tenantId?: string
}) {
  const fallback =
    'Hi {{first_name}}, your stay at {{hostel_name}} has been extended to ' +
    '{{check_out_date}}. Extra charge: {{amount}}. Ref: {{booking_ref}}.'

  const msg = await resolveSmsBody(
    'stay_extended',
    fallback,
    {
      first_name: params.firstName,
      booking_ref: params.bookingRef,
      check_out_date: params.checkOutDate,
      hostel_name: params.hostelName,
      amount: params.amount,
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendDepositRefund(params: {
  phone: string
  firstName: string
  refundAmount: string
  bookingRef: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Hi {{first_name}}, your deposit refund of {{refund_amount}} for booking ' +
    '{{booking_ref}} at {{hostel_name}} has been processed.'

  const msg = await resolveSmsBody(
    'deposit_refund',
    fallback,
    {
      first_name: params.firstName,
      refund_amount: params.refundAmount,
      booking_ref: params.bookingRef,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

// Back-compat alias for existing callers
export { sendOverdueReminder as sendPaymentReminder }

/* ── Bank draft notifications (migration 055) ────────────────────── */

export async function sendBankDraftSubmittedToAdmin(params: {
  phone: string
  studentName: string
  amountGHS: string
  bookingRef: string
  hostelName: string
  reviewUrl: string
  tenantId?: string
}) {
  const fallback =
    'New bank draft on {{hostel_name}}: {{student_name}} uploaded ' +
    'GHS {{amount}} for {{booking_ref}}. Review: {{review_url}}'

  const msg = await resolveSmsBody(
    'bank_draft_submitted',
    fallback,
    {
      student_name: params.studentName,
      amount: params.amountGHS,
      booking_ref: params.bookingRef,
      hostel_name: params.hostelName,
      review_url: params.reviewUrl,
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendBankDraftApproved(params: {
  phone: string
  firstName: string
  amountGHS: string
  bookingRef: string
  balanceGHS: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Hi {{first_name}}, your bank draft of GHS {{amount}} for booking ' +
    '{{booking_ref}} at {{hostel_name}} has been confirmed. ' +
    'Outstanding balance: GHS {{balance}}. Thank you.'

  const msg = await resolveSmsBody(
    'bank_draft_approved',
    fallback,
    {
      first_name: params.firstName,
      amount: params.amountGHS,
      booking_ref: params.bookingRef,
      balance: params.balanceGHS,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendBankDraftRejected(params: {
  phone: string
  firstName: string
  amountGHS: string
  bookingRef: string
  reason: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    "Hi {{first_name}}, we couldn't confirm your bank draft of GHS " +
    '{{amount}} for {{booking_ref}} ({{hostel_name}}). Reason: {{reason}}. ' +
    'Please re-upload via the resident portal.'

  const msg = await resolveSmsBody(
    'bank_draft_rejected',
    fallback,
    {
      first_name: params.firstName,
      amount: params.amountGHS,
      booking_ref: params.bookingRef,
      reason: params.reason,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )

  await send(params.phone, msg)
}

export async function sendMaintenanceFirstStaffReply(params: {
  phone: string
  firstName: string
  requestId: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Hi {{first_name}}, hostel staff replied to your maintenance request ' +
    '{{request_id}} at {{hostel_name}}. Open the resident portal to view.'
  const msg = await resolveSmsBody(
    'maintenance_first_staff_reply',
    fallback,
    {
      first_name: params.firstName,
      request_id: params.requestId,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )
  await send(params.phone, msg)
}

export async function sendMaintenanceStatusChange(params: {
  phone: string
  firstName: string
  requestId: string
  from: string
  to: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Hi {{first_name}}, your request {{request_id}} at {{hostel_name}} ' +
    'moved from {{from}} to {{to}}.'
  const msg = await resolveSmsBody(
    'maintenance_status_change',
    fallback,
    {
      first_name: params.firstName,
      request_id: params.requestId,
      from: params.from,
      to: params.to,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )
  await send(params.phone, msg)
}

export async function sendMaintenanceReopened(params: {
  phone: string
  firstName: string
  requestId: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Hi {{first_name}}, hostel staff reopened your request {{request_id}} ' + 'at {{hostel_name}}.'
  const msg = await resolveSmsBody(
    'maintenance_reopened',
    fallback,
    {
      first_name: params.firstName,
      request_id: params.requestId,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )
  await send(params.phone, msg)
}

export async function sendFoodOrderReady(params: {
  phone: string
  firstName: string
  orderRef: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Hi {{first_name}}, your food order {{order_ref}} at {{hostel_name}} is ready for pickup.'
  const msg = await resolveSmsBody(
    'food_order_ready',
    fallback,
    {
      first_name: params.firstName,
      order_ref: params.orderRef,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )
  await send(params.phone, msg)
}

export async function sendFoodOrderCancelled(params: {
  phone: string
  firstName: string
  orderRef: string
  reason: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Hi {{first_name}}, your food order {{order_ref}} at {{hostel_name}} was cancelled. ' +
    'Reason: {{reason}}.'
  const msg = await resolveSmsBody(
    'food_order_cancelled',
    fallback,
    {
      first_name: params.firstName,
      order_ref: params.orderRef,
      reason: params.reason,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )
  await send(params.phone, msg)
}

export async function sendFoodOrderPlacedGuest(params: {
  phone: string
  firstName: string
  orderRef: string
  trackingUrl: string
  hostelName: string
  tenantId?: string
}) {
  const fallback =
    'Hi {{first_name}}, your order {{order_ref}} at {{hostel_name}} is placed. ' +
    'Track it: {{tracking_url}}'
  const msg = await resolveSmsBody(
    'food_order_placed_guest',
    fallback,
    {
      first_name: params.firstName,
      order_ref: params.orderRef,
      tracking_url: params.trackingUrl,
      hostel_name: params.hostelName,
    },
    params.tenantId
  )
  await send(params.phone, msg)
}

export async function sendPortalCredentials(params: {
  phone: string
  firstName: string
  email: string
  password: string
  loginUrl: string
  changePasswordUrl: string
  hostelName: string
}) {
  const msg =
    `${params.hostelName} — Resident Portal Access\n` +
    `Hi ${params.firstName}!\n` +
    `Your portal account has been created.\n\n` +
    `Login: ${params.loginUrl}\n` +
    `Email: ${params.email}\n` +
    `Password: ${params.password}\n\n` +
    `IMPORTANT: Change your password after logging in:\n` +
    `${params.changePasswordUrl}`
  await send(params.phone, msg)
}
