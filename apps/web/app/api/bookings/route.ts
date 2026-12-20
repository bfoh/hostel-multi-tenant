import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { sendBookingConfirmation } from '@/lib/sms'
import { formatDate } from '@/lib/utils'
import { createBooking } from '@/lib/bookings/create-booking'
import { resolveOccupant } from '@/lib/bookings/resolve-occupant'
import { PAYMENT_METHODS } from '@/lib/payments/methods'
import { invalidRequest } from '@/lib/api/invalid'

// Front desks type numbers every way: "024 123 4567", "+233 24-123-4567",
// "(024) 1234567". Spaces and punctuation are dropped before checking.
const guestSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName:  z.string().trim().min(1).max(100),
  phone:     z.string().transform((v) => v.replace(/[\s().-]/g, '')).pipe(z.string().regex(/^\+?\d{9,15}$/)),
  email:     z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), z.string().trim().email().optional().nullable()),
})

const paymentSchema = z.object({
  method: z.enum(PAYMENT_METHODS),
  amount: z.number().int().min(1),
})

const schema = z.object({
  occupant_id:     z.string().uuid().optional(),
  guest:           guestSchema.optional(),
  room_id:         z.string().uuid(),
  check_in_date:   z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  check_out_date:  z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  source:          z.enum(['walk_in', 'phone', 'website', 'widget', 'voice_ai', 'referral']),
  semester:        z.string().optional().nullable(),
  academic_year:   z.string().optional().nullable(),
  discount_amount: z.number().int().min(0).default(0),
  discount_reason: z.string().max(200).optional().nullable(),
  notes:           z.string().max(500).optional().nullable(),
  // Payment collected at booking time (Payment Type: Full/Part), possibly
  // split across methods — see PaymentSplitInput. Omitted means "Later".
  payments:        z.array(paymentSchema).optional(),
}).refine((d) => !!d.occupant_id !== !!d.guest, {
  message: 'Provide exactly one of occupant_id or guest',
})

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const parsed = schema.safeParse(body)

  if (!parsed.success) {
    return invalidRequest(parsed.error)
  }

  const tenantId = await getServerTenantId()
  if (!tenantId) {
    return NextResponse.json({ error: 'No tenant context' }, { status: 401 })
  }

  const supabase = await createTenantAdminClientFromHeaders()
  const d = parsed.data

  // Inline guest capture (hotel booking form) resolves-or-creates the
  // occupant here, before the existing single-room creation logic — the
  // hostel dropdown flow keeps sending a real occupant_id and never hits
  // this branch.
  const occupantId = d.occupant_id ?? await resolveOccupant(supabase, tenantId, d.guest!)

  let receivedBy: string | undefined
  if (d.payments && d.payments.length > 0) {
    const authClient = await createClient()
    const { data: { user } } = await authClient.auth.getUser()
    receivedBy = user?.id
  }

  const result = await createBooking(supabase, tenantId, { ...d, occupant_id: occupantId, receivedBy })
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }

  // Fire SMS confirmation — non-blocking
  try {
    const [occupantRes, tenantRes] = await Promise.all([
      supabase.from('occupants').select('first_name, phone').eq('id', occupantId).single(),
      supabase.from('tenants').select('name').eq('id', tenantId).single(),
    ])
    if (occupantRes.data?.phone) {
      sendBookingConfirmation({
        phone:       occupantRes.data.phone,
        firstName:   occupantRes.data.first_name,
        bookingRef:  result.bookingRef,
        roomNumber:  result.roomNumber ?? '—',
        checkInDate: formatDate(d.check_in_date),
        hostelName:  tenantRes.data?.name ?? 'Your Property',
        tenantId,
      }).catch(() => {}) // swallow errors — SMS must never break booking creation
    }
  } catch { /* non-critical */ }

  return NextResponse.json({ id: result.bookingId, booking_ref: result.bookingRef }, { status: 201 })
}
