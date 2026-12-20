import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendBookingConfirmation, sendAdminBookingAlert } from '@/lib/sms'
import { sendEmail, bookingConfirmationHtml, adminAlertHtml } from '@/lib/email'
import { initBookingPayment } from '@/lib/booking-payment'
import { calculateRoomHarmonyScore } from '@/lib/matching'
import { paymentLimiter, enforceRateLimit } from '@/lib/rate-limit'
import { getTenantAdminContacts } from '@/lib/notifications/admin-recipients'
import { formatGHS } from '@/lib/utils'
import { isValidStayRange, STAY_RANGE_ERROR } from '@/lib/validation/stay-dates'
import { quoteStay, bookingAmounts } from '@/lib/pricing/rate-overrides'
import { loadTenantRateOverrides } from '@/lib/pricing/load-rate-overrides'
import { checkoutMode } from '@/lib/booking/checkout-mode'
import { getConnectSettings, loadCalendar } from '@/lib/connect/settings'
import { addDays, calendarPrice, stayAvailability, unavailableMessage, type RoomCalendar } from '@/lib/connect/calendar'

const schema = z.object({
  category_id: z.string().uuid(),
  check_in_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  check_out_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  first_name: z.string().min(1).max(100),
  last_name: z.string().min(1).max(100),
  phone: z.string().min(9).max(20),
  email: z.string().email().optional().nullable(),
  institution: z.string().max(200).optional().nullable(),
  student_id: z.string().max(50).optional().nullable(),
  gender: z.enum(['male', 'female', 'prefer_not_to_say']).optional().nullable(),
  date_of_birth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  national_id_type: z.enum(['ghana_card', 'passport', 'voters_id', 'nhis']).optional().nullable(),
  national_id_number: z.string().max(50).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
  matching_profile: z
    .object({
      cleanliness: z.number().int().min(1).max(5).nullable().optional(),
      sleep_schedule: z.enum(['early_bird', 'night_owl', 'flexible']).nullable().optional(),
      study_preference: z
        .enum(['in_room_quiet', 'in_room_background_noise', 'library'])
        .nullable()
        .optional(),
      guest_frequency: z.enum(['none', 'rare', 'frequent']).nullable().optional(),
      noise_tolerance: z.number().int().min(1).max(5).nullable().optional(),
      ac_preference: z.enum(['ac_cold', 'fan_only', 'no_preference']).nullable().optional(),
      hobbies: z.array(z.string()).default([]),
      religion: z
        .enum(['christian', 'muslim', 'traditional', 'other', 'none', 'prefer_not_to_say'])
        .nullable()
        .optional(),
      religiosity_level: z.enum(['devout', 'moderate', 'not_religious']).nullable().optional(),
      relationship_status: z.enum(['single', 'in_relationship', 'married']).nullable().optional(),
    })
    .nullable()
    .optional(),
}).refine((d) => isValidStayRange(d.check_in_date, d.check_out_date), STAY_RANGE_ERROR)

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  // This route creates a booking AND fans out to Paystack + SMS + email per
  // hit, matching the cost profile of the other Paystack-initiating routes
  // (paymentLimiter) rather than a plain public read (publicLimiter).
  const limited = await enforceRateLimit(paymentLimiter, req, 'public-book')
  if (limited) return limited

  const { slug } = await params
  const supabase = createAdminClient()

  // Resolve tenant
  const { data: tenant } = await supabase
    .from('tenants')
    .select(
      'id, name, is_active, paystack_subaccount_code, roommate_matching_enabled, booking_payment_mode, online_booking_enabled'
    )
    .eq('slug', slug)
    .single()

  if (!tenant || !tenant.is_active) {
    return NextResponse.json({ error: 'Hostel not found' }, { status: 404 })
  }

  // Defense in depth — the booking page itself already shows zero rooms
  // when paused, but a stale page or a direct API hit shouldn't slip through.
  if (tenant.online_booking_enabled === false) {
    return NextResponse.json(
      {
        error:
          'Online booking is currently paused for this property. Please contact them directly.',
      },
      { status: 409 }
    )
  }

  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 422 })
  }

  const d = parsed.data

  // Verify category belongs to this tenant
  const { data: category } = await supabase
    .from('room_categories')
    .select('id, name, base_rate, rate_unit, capacity')
    .eq('id', d.category_id)
    .eq('tenant_id', tenant.id)
    .eq('is_active', true)
    .single()

  if (!category) {
    return NextResponse.json({ error: 'Room type not found' }, { status: 404 })
  }

  // Who decides availability (lib/connect/settings.ts): Beddilo's rooms, or
  // the property's own system through the calendar it sends (Beddilo
  // Connect). An externally managed property gets no Beddilo room: its
  // system assigns one when it acknowledges the booking.
  const connect = await getConnectSettings(tenant.id, supabase as any)
  const external = connect.inventory_source === 'external'
  let calendar: RoomCalendar | undefined
  let assignedRoomId: string | null = null

  if (external) {
    calendar = (await loadCalendar(tenant.id, d.check_in_date, addDays(d.check_out_date, 1), supabase as any, [category.id])).get(category.id)
    const availability = stayAvailability(calendar, category.rate_unit, d.check_in_date, d.check_out_date)
    if (!availability.ok) {
      return NextResponse.json({ error: unavailableMessage(availability) }, { status: 409 })
    }
  } else {
    // Rooms with space for these dates (migration 157): the same rule the
    // database enforces on insert, by date, leaving out rooms on hold and
    // rooms another site's calendar says are taken. Fullest room first, so
    // rooms fill before empty ones open.
    const { data: freeRooms, error: freeError } = await (supabase as any).rpc('room_free_for_dates', {
      p_tenant_id: tenant.id,
      p_category_id: category.id,
      p_in: d.check_in_date,
      p_out: d.check_out_date,
    })
    let roomCandidates = (freeRooms ?? []) as Array<{ room_id: string; free_beds: number }>
    if (freeError) {
      // Before migration 157: today's free beds, as before.
      console.error('[book] room_free_for_dates failed, using room_occupancy_v:', freeError.message)
      const { data: occupancy } = await supabase
        .from('room_occupancy_v')
        .select('room_id, free_beds, manual_status')
        .eq('tenant_id', tenant.id)
        .eq('category_id', category.id)
        .gt('free_beds', 0)
        .not('manual_status', 'in', '("maintenance","blocked")')
        .order('free_beds', { ascending: true })
      roomCandidates = ((occupancy ?? []) as Array<{ room_id: string | null; free_beds: number | null }>)
        .map((r) => ({ room_id: r.room_id as string, free_beds: r.free_beds ?? 0 }))
    }

    if (roomCandidates.length === 0) {
      return NextResponse.json({ error: 'This room isn’t available for those dates. Try other dates or another room.' }, { status: 409 })
    }


    assignedRoomId = roomCandidates[0].room_id as string

    // If roommate matching is enabled and room category capacity is shared (>1)
    if (tenant.roommate_matching_enabled && category.capacity > 1) {
      try {
        const roomIds = roomCandidates.map((rc) => rc.room_id as string)
        // Fetch active bookings in these candidate rooms during the requested dates
        const { data: activeBookings } = await supabase
          .from('bookings')
          .select('room_id, occupant_id')
          .in('room_id', roomIds)
          .lte('check_in_date', d.check_out_date)
          .gte('check_out_date', d.check_in_date)
          .in('status', ['pending_payment', 'confirmed', 'checked_in'])

        if (activeBookings && activeBookings.length > 0) {
          const occupantIds = Array.from(new Set(activeBookings.map((b) => b.occupant_id)))
          const { data: profiles } = await supabase
            .from('occupant_matching_profiles')
            .select('*')
            .in('occupant_id', occupantIds)

          const profileMap = new Map(profiles?.map((p) => [p.occupant_id, p]) ?? [])

          // Score each candidate room
          const scoredRooms = roomCandidates.map((rc) => {
            // Get occupants in this room
            const occupantIdsInRoom = activeBookings
              .filter((b) => b.room_id === rc.room_id)
              .map((b) => b.occupant_id)

            const roomProfiles = occupantIdsInRoom
              .map((oid) => profileMap.get(oid))
              .filter((p): p is NonNullable<typeof p> => !!p)

            const targetProfile = d.matching_profile ?? null
            const score = calculateRoomHarmonyScore(targetProfile, roomProfiles)

            return {
              room_id: rc.room_id as string,
              free_beds: rc.free_beds as number,
              score,
            }
          })

          // Sort: highest compatibility first, then fewest free beds (compactness)
          scoredRooms.sort((a, b) => {
            if (b.score !== a.score) {
              return b.score - a.score
            }
            return a.free_beds - b.free_beds
          })

          assignedRoomId = scoredRooms[0].room_id
        }
      } catch (err) {
        console.error('[Roommate Matching] Error during automated room assignment:', err)
        // Fallback to the first available room candidate (default behavior)
      }
    }
  }

  // Create or find occupant
  let occupantId: string

  const { data: existingOccupant } = await supabase
    .from('occupants')
    .select('id')
    .eq('tenant_id', tenant.id)
    .eq('phone', d.phone)
    .maybeSingle()

  if (existingOccupant) {
    occupantId = existingOccupant.id
  } else {
    const { data: newOccupant, error: occupantError } = await supabase
      .from('occupants')
      .insert({
        tenant_id: tenant.id,
        first_name: d.first_name,
        last_name: d.last_name,
        phone: d.phone,
        email: d.email,
        institution: d.institution,
        student_id: d.student_id,
        gender: d.gender,
        date_of_birth: d.date_of_birth,
        national_id_type: d.national_id_type,
        national_id_number: d.national_id_number,
        status: 'pending',
        type: d.institution ? 'student' : 'guest',
      })
      .select('id')
      .single()

    if (occupantError || !newOccupant) {
      return NextResponse.json({ error: 'Failed to create occupant record' }, { status: 500 })
    }
    occupantId = newOccupant.id
  }

  // Generate booking reference: e.g. ABR-2026-047382
  const prefix = slug.replace(/-/g, '').slice(0, 3).toUpperCase()
  const year = new Date().getFullYear()
  const suffix = Math.floor(100000 + Math.random() * 900000)
  const bookingRef = `${prefix}-${year}-${suffix}`

  // How the guest pays (lib/booking/checkout-mode.ts): online only when the
  // owner chose it AND Paystack can take the money; otherwise the booking is
  // a reservation paid at the property — confirmed now, payment_status
  // 'unpaid' until the guest pays on arrival (the same state walk-in and
  // manual admin bookings use), and never auto-cancelled by the hold sweep.
  let payAtHostel = checkoutMode(tenant) === 'pay_at_property'
  // Seasonal prices and discounts from Settings → Rates (lib/pricing):
  // the same quote the booking page showed the guest.
  const quote = quoteStay({
    baseRate: category.base_rate,
    rateUnit: category.rate_unit,
    categoryId: category.id,
    checkIn: d.check_in_date,
    checkOut: d.check_out_date,
    overrides: await loadTenantRateOverrides(tenant.id, supabase as any),
    basePriceOn: external ? (date) => calendarPrice(calendar, date) : undefined,
  })
  const amounts = bookingAmounts(quote)
  // What the guest pays (bookings.final_amount = total − discount).
  const totalAmount = quote.total
  const holdExpiresAt = payAtHostel ? null : new Date(Date.now() + 30 * 60_000).toISOString()

  // Create booking
  const { data: booking, error: bookingError } = await supabase
    .from('bookings')
    .insert({
      tenant_id: tenant.id,
      occupant_id: occupantId,
      room_id: assignedRoomId as string,
      // Migration 156 (the generated types predate it): room_id is null for
      // a property whose own system assigns rooms, which then acknowledges
      // the booking through Beddilo Connect.
      // Only set for those properties, so ordinary bookings never depend on
      // these columns.
      ...(external ? ({ category_id: category.id, connect_status: 'pending' } as unknown as Record<string, never>) : {}),
      booking_ref: bookingRef,
      check_in_date: d.check_in_date,
      check_out_date: d.check_out_date,
      rate_per_unit: amounts.rate_per_unit,
      rate_unit: category.rate_unit,
      total_amount: amounts.total_amount,
      discount_amount: amounts.discount_amount,
      discount_reason: amounts.discount_reason,
      paid_amount: 0,
      payment_status: 'unpaid',
      status: payAtHostel ? 'confirmed' : 'pending_payment',
      source: 'website',
      hold_expires_at: holdExpiresAt,
      notes: d.notes,
    })
    .select('id, booking_ref')
    .single()

  if (bookingError?.message?.includes('connect_unavailable') || bookingError?.message?.includes('room_blocked') || bookingError?.code === '23P01') {
    // Someone took the last room for these dates a moment ago.
    return NextResponse.json(
      { error: 'This room isn’t available for those dates any more. Try other dates or another room.' },
      { status: 409 }
    )
  }
  if (bookingError || !booking) {
    return NextResponse.json({ error: bookingError?.message ?? 'Booking failed' }, { status: 500 })
  }

  // Save occupant matching profile if roommate matching is enabled and provided
  if (tenant.roommate_matching_enabled && category.capacity > 1 && d.matching_profile) {
    try {
      await supabase.from('occupant_matching_profiles').upsert(
        {
          tenant_id: tenant.id,
          occupant_id: occupantId,
          ...d.matching_profile,
        },
        { onConflict: 'tenant_id,occupant_id' }
      )
    } catch (err) {
      console.error('[Roommate Matching] Error upserting matching profile:', err)
    }
  }

  // Note: with multi-occupancy (migration 070), bed holds come from the
  // bookings row itself via room_occupancy_v, not from rooms.status. The old
  // `rooms.update status='reserved'` flip is intentionally removed — it would
  // mark the whole room held even when other beds remain bookable.

  // Initialize Paystack hosted payment (card / momo / bank / bank_transfer)
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? `https://${req.headers.get('host') ?? 'localhost:3000'}`
  const callbackUrl = `${appUrl}/api/public/${slug}/pay/callback?booking_id=${booking.id}`

  let payment: { authorization_url: string; reference: string; amount: number } | null = null
  if (!payAtHostel) {
    try {
      const result = await initBookingPayment({
        tenantId: tenant.id,
        tenantSubaccount: tenant.paystack_subaccount_code ?? null,
        bookingId: booking.id,
        bookingRef: booking.booking_ref,
        amountPesewas: totalAmount,
        email: d.email ?? null,
        callbackUrl,
        source: 'public_booking',
      })
      if (result) {
        payment = {
          authorization_url: result.authorizationUrl,
          reference: result.reference,
          amount: result.amount,
        }
      }
    } catch (err) {
      console.error('[POST /api/public/[slug]/book] payment init failed', err)
    }
  }

  // Paystack couldn't start a payment (outage, rejected request): keep the
  // guest's room as a pay-at-property reservation instead of leaving an
  // unpayable hold for the sweep to cancel.
  let onlinePaymentFailed = false
  if (!payAtHostel && !payment) {
    const { error: fallbackError } = await supabase
      .from('bookings')
      .update({ status: 'confirmed', hold_expires_at: null })
      .eq('id', booking.id)
    if (fallbackError) {
      console.error('[POST /api/public/[slug]/book] pay-at-property fallback failed', fallbackError)
    } else {
      payAtHostel = true
      onlinePaymentFailed = true
    }
  }

  // Fetch tenant branding for email
  const { data: tenantFull } = await supabase
    .from('tenants')
    .select('primary_color, logo_url, contact_phone')
    .eq('id', tenant.id)
    .single()

  const primaryColor = tenantFull?.primary_color ?? '#2563EB'
  const logoUrl = (tenantFull as any)?.logo_url ?? null

  // SMS confirmation (non-blocking)
  sendBookingConfirmation({
    phone: d.phone,
    firstName: d.first_name,
    bookingRef: booking.booking_ref,
    roomNumber: assignedRoomId ?? category.name,
    checkInDate: d.check_in_date,
    hostelName: tenant.name,
    tenantId: tenant.id,
  }).catch(() => {})

  // Email confirmation (non-blocking, only if email provided)
  if (d.email) {
    const formatDate = (s: string) =>
      new Date(s + 'T00:00:00').toLocaleDateString('en-GH', { dateStyle: 'long' })
    sendEmail({
      to: d.email,
      senderName: tenant.name,
      subject: payAtHostel ? `Booking confirmed — ${tenant.name}` : `Your room is on hold — ${tenant.name}`,
      html: bookingConfirmationHtml({
        hostelName: tenant.name,
        primaryColor,
        logoUrl,
        guestName: `${d.first_name} ${d.last_name}`,
        bookingRef: booking.booking_ref,
        roomName: category.name,
        checkInDate: formatDate(d.check_in_date),
        checkOutDate: formatDate(d.check_out_date),
        amountGHS: formatGHS(totalAmount),
        contactPhone: tenantFull?.contact_phone ?? undefined,
        paymentMode: payAtHostel ? 'pay_at_property' : 'online',
      }),
    }).catch(() => {})
  }

  // Owner/admin alert (non-blocking) — the gap Abrempong reported: no one on
  // the hostel side previously heard about an online booking at all.
  getTenantAdminContacts(supabase, tenant.id)
    .then((admins) => {
      const guestName = `${d.first_name} ${d.last_name}`
      const eventLine = `New online booking from ${guestName} — ${category.name}, ${d.check_in_date} to ${d.check_out_date} (${booking.booking_ref})`

      if (admins.smsEnabled) {
        for (const phone of admins.phones) {
          sendAdminBookingAlert({
            phone,
            hostelName: tenant.name,
            eventLine,
            tenantId: tenant.id,
          }).catch(() => {})
        }
      }
      if (admins.emailEnabled) {
        for (const email of admins.emails) {
          sendEmail({
            to: email,
            senderName: tenant.name,
            subject: `New booking — ${booking.booking_ref}`,
            html: adminAlertHtml({
              hostelName: tenant.name,
              primaryColor,
              logoUrl,
              title: 'New online booking',
              lines: [
                { label: 'Guest', value: guestName },
                { label: 'Room', value: category.name },
                { label: 'Check-in', value: d.check_in_date },
                { label: 'Amount', value: formatGHS(totalAmount) },
                ...(quote.discount > 0
                  ? [{ label: 'Offer', value: `${amounts.discount_reason} (−${formatGHS(quote.discount)})` }]
                  : []),
                { label: 'Payment', value: payAtHostel ? 'Guest pays at the property' : 'Online (Paystack), awaiting payment' },
                { label: 'Booking', value: booking.booking_ref },
              ],
            }),
          }).catch(() => {})
        }
      }
    })
    .catch(() => {})

  return NextResponse.json(
    {
      booking_ref: booking.booking_ref,
      booking_id: booking.id,
      room_type: category.name,
      check_in_date: d.check_in_date,
      check_out_date: d.check_out_date,
      amount: totalAmount,
      rate: amounts.rate_per_unit,
      units: quote.units,
      // The usual price and the offer, when the stay is discounted.
      was_amount: quote.discount > 0 ? quote.baseTotal : null,
      offer_name: quote.discount > 0 ? amounts.discount_reason : null,
      rate_unit: category.rate_unit,
      status: payAtHostel ? 'confirmed' : 'pending_payment',
      pay_at_hostel: payAtHostel,
      online_payment_failed: onlinePaymentFailed,
      payment,
    },
    { status: 201 }
  )
}
