import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { headers } from 'next/headers'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import {
  sendEmail,
  bookingConfirmationHtml,
  checkoutSummaryHtml,
  checkInConfirmationHtml,
  adminAlertHtml,
} from '@/lib/email'
import {
  sendBookingConfirmation,
  sendCheckedInSms,
  sendCheckedOutSms,
  sendAdminBookingAlert,
} from '@/lib/sms'
import { getTenantAdminContacts } from '@/lib/notifications/admin-recipients'
import { tenantHost, bareRootDomain, type BusinessType } from '@/lib/tenant/host-classification'
import { requireTenantRole } from '@/lib/auth/tenant-role'

const schema = z.object({
  status: z.enum(['confirmed', 'checked_in', 'checked_out', 'no_show']),
})

const STATUS_ROLES = ['owner', 'manager', 'receptionist'] as const
const ALLOWED_TRANSITIONS: Record<string, readonly string[]> = {
  enquiry: ['confirmed'],
  pending_confirmation: ['confirmed'],
  pending_payment: ['confirmed', 'no_show'],
  confirmed: ['checked_in', 'no_show'],
  checked_in: ['checked_out'],
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const headersList = await headers()
  const tenantId = headersList.get('x-tenant-id') ?? ''
  if (!tenantId) return NextResponse.json({ error: 'No tenant context' }, { status: 401 })

  const role = await requireTenantRole(tenantId, STATUS_ROLES)
  if (role instanceof NextResponse) return role

  const body = await request.json().catch(() => null)
  const parsed = schema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
  }

  const nextStatus = parsed.data.status
  const supabase = await createTenantAdminClientFromHeaders()

  // Fetch current booking with guest + room + tenant context for emails
  const { data: booking } = await supabase
    .from('bookings')
    .select(
      `
      id, booking_ref, status, room_id, occupant_id, check_in_date, check_out_date, final_amount, paid_amount, review_token, review_requested_at,
      occupants(first_name, last_name, email, phone),
      rooms(room_number, room_categories(name)),
      tenants(name, primary_color, logo_url, contact_phone, slug, business_type)
    `
    )
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .single()

  if (!booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
  }

  if (!(ALLOWED_TRANSITIONS[booking.status] ?? []).includes(nextStatus)) {
    return NextResponse.json(
      { error: `Invalid booking status transition: ${booking.status} -> ${nextStatus}` },
      { status: 409 }
    )
  }

  const updatePayload: {
    status: typeof nextStatus
    actual_check_in?: string
    actual_check_out?: string
    review_token?: string
    review_requested_at?: string
  } = { status: nextStatus }

  // Was the guest already sent the rate-your-stay link (by the daily
  // review-request job)? Then the checkout SMS goes without it.
  const alreadyAskedForReview = !!(booking as { review_requested_at?: string | null }).review_requested_at
  const guestPhone = (() => {
    const o = Array.isArray(booking.occupants) ? booking.occupants[0] : booking.occupants
    return (o as { phone?: string | null } | null)?.phone ?? null
  })()

  // One-tap portal link — generated once, the first time it's needed
  // (confirmation or checkout, whichever comes first) and reused for the
  // rest of the booking's lifecycle rather than regenerated each time.
  let reviewToken: string | null = booking.review_token
  if (nextStatus === 'checked_in') {
    updatePayload.actual_check_in = new Date().toISOString()
  } else if (nextStatus === 'checked_out') {
    updatePayload.actual_check_out = new Date().toISOString()
    if (!reviewToken) {
      reviewToken = crypto.randomUUID()
      updatePayload.review_token = reviewToken
    }
    // The checkout SMS below carries the review link; record it so the
    // daily job doesn't ask again.
    if (guestPhone && !alreadyAskedForReview) updatePayload.review_requested_at = new Date().toISOString()
  } else if (nextStatus === 'confirmed' && !reviewToken) {
    reviewToken = crypto.randomUUID()
    updatePayload.review_token = reviewToken
  }

  const { error } = await supabase.from('bookings').update(updatePayload).eq('id', id)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Promote occupant lifecycle to match the booking transition.
  if (booking.occupant_id) {
    if (nextStatus === 'checked_in') {
      await (supabase.from('occupants') as any)
        .update({ status: 'active' })
        .eq('id', booking.occupant_id)
        .neq('status', 'active')
    } else if (nextStatus === 'checked_out') {
      // Only mark the occupant checked_out if they have no other active stay.
      const { count: stillActive } = await supabase
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .eq('occupant_id', booking.occupant_id)
        .neq('id', id)
        .in('status', ['confirmed', 'checked_in', 'pending_payment'])

      if (!stillActive) {
        await (supabase.from('occupants') as any)
          .update({ status: 'checked_out' })
          .eq('id', booking.occupant_id)
      }
    }
  }

  // Send transactional email (non-blocking)
  const occ = Array.isArray(booking.occupants) ? booking.occupants[0] : booking.occupants
  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms
  const cat = room
    ? Array.isArray((room as any).room_categories)
      ? (room as any).room_categories[0]
      : (room as any).room_categories
    : null
  const tenant = Array.isArray(booking.tenants) ? booking.tenants[0] : booking.tenants

  // Guest portal link carrying the review token: the confirmation email's
  // "manage booking" link and, at checkout, the rate-your-stay link in both
  // the email and the SMS.
  let portalUrl: string | undefined
  if (reviewToken && tenant?.slug && tenant.business_type) {
    const rootDomain = bareRootDomain(process.env.NEXT_PUBLIC_APP_DOMAIN)
    const host = tenantHost(tenant.slug, tenant.business_type as BusinessType, rootDomain)
    portalUrl = `https://${host}/portal?reviewToken=${reviewToken}`
  }

  if (occ?.email && tenant) {
    const guestName = `${occ.first_name} ${occ.last_name}`
    const hostelName = tenant.name
    const primaryColor = tenant.primary_color ?? '#2563EB'
    const logoUrl = (tenant as any).logo_url ?? null
    const formatDate = (d: string) =>
      new Date(d + 'T00:00:00').toLocaleDateString('en-GH', { dateStyle: 'long' })
    const formatGHS = (p: number) =>
      new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' }).format(p / 100)
    const bookingRef = (booking as { booking_ref?: string | null }).booking_ref ?? id.slice(0, 8).toUpperCase()


    if (nextStatus === 'confirmed') {
      sendEmail({
        to: occ.email,
        senderName: hostelName,
        subject: `Booking Confirmed — ${hostelName}`,
        html: bookingConfirmationHtml({
          hostelName,
          primaryColor,
          logoUrl,
          guestName,
          bookingRef,
          roomName: cat?.name ?? room?.room_number ?? 'Your room',
          checkInDate: formatDate(booking.check_in_date),
          checkOutDate: booking.check_out_date ? formatDate(booking.check_out_date) : 'TBD',
          amountGHS: formatGHS(booking.final_amount ?? 0),
          contactPhone: tenant.contact_phone ?? undefined,
          portalUrl,
        }),
      }).catch(() => {})
    }

    if (nextStatus === 'checked_out') {
      sendEmail({
        to: occ.email,
        senderName: hostelName,
        subject: `Thanks for staying — ${hostelName}`,
        html: checkoutSummaryHtml({
          hostelName,
          primaryColor,
          logoUrl,
          guestName,
          bookingRef,
          roomName: cat?.name ?? room?.room_number ?? 'Your room',
          checkOutDate: new Date().toLocaleDateString('en-GH', { dateStyle: 'long' }),
          totalPaid: formatGHS(booking.paid_amount ?? 0),
          reviewUrl: portalUrl,
        }),
      }).catch(() => {})
    }

    if (nextStatus === 'checked_in') {
      sendEmail({
        to: occ.email,
        senderName: hostelName,
        subject: `You're checked in — ${hostelName}`,
        html: checkInConfirmationHtml({
          hostelName,
          primaryColor,
          logoUrl,
          guestName,
          bookingRef,
          roomName: cat?.name ?? room?.room_number ?? 'Your room',
        }),
      }).catch(() => {})
    }
  }

  // Guest SMS + owner/admin alert for every status transition (non-blocking)
  // — previously only the two email sends above existed, and nothing at all
  // reached the owner/admin on any transition.
  if (tenant) {
    const guestName = occ ? `${occ.first_name} ${occ.last_name}` : 'Guest'
    const hostelName = tenant.name
    const bookingRef = (booking as { booking_ref?: string | null }).booking_ref ?? id.slice(0, 8).toUpperCase()
    const roomLabel = cat?.name ?? room?.room_number ?? ''

    if (occ?.phone) {
      if (nextStatus === 'confirmed') {
        sendBookingConfirmation({
          phone: occ.phone,
          firstName: occ.first_name,
          bookingRef,
          roomNumber: roomLabel,
          checkInDate: booking.check_in_date,
          hostelName,
          tenantId,
        }).catch(() => {})
      } else if (nextStatus === 'checked_in') {
        sendCheckedInSms({
          phone: occ.phone,
          firstName: occ.first_name,
          roomNumber: roomLabel,
          bookingRef,
          hostelName,
          tenantId,
        }).catch(() => {})
      } else if (nextStatus === 'checked_out') {
        sendCheckedOutSms({
          phone: occ.phone,
          firstName: occ.first_name,
          bookingRef,
          hostelName,
          tenantId,
          reviewUrl: alreadyAskedForReview ? undefined : portalUrl,
        }).catch(() => {})
      }
    }

    if (['confirmed', 'checked_in', 'checked_out'].includes(nextStatus)) {
      const eventLabel = {
        confirmed: 'Booking confirmed',
        checked_in: 'Guest checked in',
        checked_out: 'Guest checked out',
      }[nextStatus as 'confirmed' | 'checked_in' | 'checked_out']
      const eventLine = `${eventLabel}: ${guestName}${roomLabel ? ` — ${roomLabel}` : ''} (${bookingRef})`

      getTenantAdminContacts(supabase, tenantId)
        .then((admins) => {
          if (admins.smsEnabled) {
            for (const phone of admins.phones) {
              sendAdminBookingAlert({ phone, hostelName, eventLine, tenantId }).catch(() => {})
            }
          }
          if (admins.emailEnabled) {
            for (const email of admins.emails) {
              sendEmail({
                to: email,
                senderName: hostelName,
                subject: `${eventLabel} — ${bookingRef}`,
                html: adminAlertHtml({
                  hostelName,
                  primaryColor: tenant.primary_color ?? '#2563EB',
                  logoUrl: (tenant as any).logo_url ?? null,
                  title: eventLabel,
                  lines: [
                    { label: 'Guest', value: guestName },
                    ...(roomLabel ? [{ label: 'Room', value: roomLabel }] : []),
                    { label: 'Booking', value: bookingRef },
                  ],
                }),
              }).catch(() => {})
            }
          }
        })
        .catch(() => {})
    }
  }

  // Sync room status based on remaining active bookings vs capacity
  if (booking.room_id) {
    const { data: roomData } = await supabase
      .from('rooms')
      .select('category:room_categories(capacity)')
      .eq('id', booking.room_id)
      .single()

    const cat = Array.isArray(roomData?.category) ? roomData?.category[0] : roomData?.category
    const capacity = cat?.capacity ?? 1

    // Count remaining active bookings (excluding the one just updated)
    const { count: remaining } = await supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('room_id', booking.room_id)
      .neq('id', id)
      .in('status', ['pending_payment', 'confirmed', 'checked_in'])

    const activeRemaining = remaining ?? 0

    let roomStatus: 'available' | 'occupied' | 'reserved'
    if (nextStatus === 'checked_in') {
      // This booking is now checked in — checked_in counts as active
      const totalActive = activeRemaining + 1
      roomStatus = totalActive >= capacity ? 'occupied' : 'reserved'
    } else if (nextStatus === 'checked_out' || nextStatus === 'no_show') {
      roomStatus =
        activeRemaining === 0 ? 'available' : activeRemaining >= capacity ? 'occupied' : 'reserved'
    } else {
      roomStatus = activeRemaining >= capacity ? 'occupied' : 'reserved'
    }

    const roomUpdate: Record<string, unknown> = { status: roomStatus }
    if (nextStatus === 'checked_out') {
      roomUpdate.housekeeping_status = 'dirty'
    }
    await (supabase.from('rooms') as any).update(roomUpdate).eq('id', booking.room_id)

    // Auto-create housekeeping task on checkout
    if (nextStatus === 'checked_out') {
      // Find next confirmed/pending booking for this room to set due_by + priority
      const { data: nextBooking } = await supabase
        .from('bookings')
        .select('check_in_date')
        .eq('room_id', booking.room_id)
        .in('status', ['confirmed', 'pending_payment'])
        .gt('check_in_date', new Date().toISOString().split('T')[0])
        .order('check_in_date')
        .limit(1)
        .single()

      const dueBy = nextBooking?.check_in_date ?? null
      const daysUntil = dueBy
        ? Math.ceil((new Date(dueBy).getTime() - Date.now()) / 86400000)
        : null
      const priority =
        daysUntil === null
          ? 'normal'
          : daysUntil <= 0
            ? 'urgent'
            : daysUntil === 1
              ? 'high'
              : 'normal'

      // Find a housekeeper (staff in housekeeping department)
      const { data: housekeeper } = await supabase
        .from('staff_profiles')
        .select('id')
        .eq('tenant_id', tenantId)
        .eq('is_active', true)
        .ilike('department', '%house%')
        .limit(1)
        .maybeSingle()

      if (tenantId) {
        await supabase.from('housekeeping_tasks').insert({
          tenant_id: tenantId,
          room_id: booking.room_id,
          booking_id: id,
          assigned_to: housekeeper?.id ?? null,
          status: 'pending',
          priority,
          due_by: dueBy,
          source: 'checkout',
        })
      }
    }
  }

  return NextResponse.json({ ok: true })
}
