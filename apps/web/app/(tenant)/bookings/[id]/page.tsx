import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { headers } from 'next/headers'
import { ChevronLeft } from 'lucide-react'

import { getBookingById } from '@/lib/data/bookings'
import { formatGHS, formatDate, initials } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BookingActions } from '@/components/bookings/booking-actions'
import { RecordPaymentForm } from '@/components/bookings/record-payment-form'
import { ReversePaymentButton } from '@/components/bookings/reverse-payment-button'
import { PaymentPlanCard } from '@/components/bookings/payment-plan-card'
import { InvoicePdfButton } from '@/components/bookings/invoice-pdf-button'
import { LeasePdfButton } from '@/components/bookings/lease-pdf-button'
import { RoomTransferButton } from '@/components/bookings/room-transfer-button'
import { DepositCard } from '@/components/bookings/deposit-card'
import { BookingChargesCard } from '@/components/bookings/booking-charges-card'
import { ExtendStayCard } from '@/components/bookings/extend-stay-card'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { getServerTenantId, getServerBusinessType } from '@/lib/auth/tenant'
import { PAYMENT_METHOD_LABEL } from '@/lib/payments/methods'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const b = await getBookingById(id)
  return { title: b ? `Booking ${b.booking_ref}` : 'Booking not found' }
}

const STATUS_BADGE: Record<string, string> = {
  pending_payment: 'bg-warning-subtle text-warning-fg border-warning/20',
  confirmed: 'bg-brand-subtle text-brand border-brand/20',
  checked_in: 'bg-success-subtle text-success border-success/20',
  checked_out: 'bg-surface-sunken text-text-secondary border-border',
  cancelled: 'bg-danger-subtle text-danger border-danger/20',
  no_show: 'bg-danger-subtle text-danger border-danger/20',
}

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [booking, isHotel] = await Promise.all([
    getBookingById(id),
    getServerBusinessType().then((t) => t === 'hotel'),
  ])

  if (!booking) notFound()

  // Reversing a payment is owner/manager-only — matches the same plain
  // x-tenant-role read already used for canEditBank in settings/page.tsx
  // (UI-only gating; the reverse API route enforces the real check).
  const callerRole = (await headers()).get('x-tenant-role')
  const canManagePayments = callerRole === 'owner' || callerRole === 'manager'
  const canCancelBooking = callerRole === 'owner' || callerRole === 'manager'

  // Fetch payment plan (if any)
  const supabase = await createTenantAdminClientFromHeaders()
  const { data: paymentPlan } = await supabase
    .from('payment_plans')
    .select('*, payment_plan_installments(*)')
    .eq('booking_id', id)
    .maybeSingle()

  // Beddilo Connect (migration 156): a booking for a property whose own
  // system manages its rooms has a room type, not a room, until that system
  // takes it. Read separately so this page never depends on those columns.
  const { data: connectRow } = await (supabase as any)
    .from('bookings')
    .select('external_ref, connect_status, room_categories(name)')
    .eq('id', id)
    .maybeSingle()
  const connectType = connectRow
    ? (Array.isArray(connectRow.room_categories) ? connectRow.room_categories[0] : connectRow.room_categories)
    : null

  const { data: deposit } = await supabase
    .from('damage_deposits')
    .select('*')
    .eq('booking_id', id)
    .maybeSingle()

  // Folio charges are a hotel-only feature — no query/UI for hostel tenants.
  const { data: charges } = isHotel
    ? await supabase
        .from('booking_charges')
        .select('*')
        .eq('booking_id', id)
        .order('created_at', { ascending: false })
    : { data: [] as any[] }

  // Paystack is only live when both the platform key AND the tenant's subaccount are set
  const tenantId = await getServerTenantId()
  const { data: tenantRow } = tenantId
    ? await supabase.from('tenants').select('paystack_subaccount_code').eq('id', tenantId).single()
    : { data: null }
  const paystackReady = !!process.env.PAYSTACK_SECRET_KEY && !!tenantRow?.paystack_subaccount_code

  const occupant = Array.isArray(booking.occupant) ? booking.occupant[0] : booking.occupant
  const room = Array.isArray(booking.room) ? booking.room[0] : booking.room
  const category = room?.category
    ? Array.isArray(room.category)
      ? room.category[0]
      : room.category
    : null
  const payments = Array.isArray(booking.booking_payments) ? booking.booking_payments : []
  const successPayments = payments.filter((p) => p.status === 'success')
  // A booking's true bill is final_amount + its folio charges (hotel-only,
  // deliberately not folded into the final_amount generated column — see
  // supabase/migrations/20240001000128_booking_charges.sql).
  const chargesOwed = (charges ?? [])
    .filter((c: any) => !c.paid)
    .reduce((s: number, c: any) => s + c.amount, 0)
  const balance = booking.final_amount - booking.paid_amount + chargesOwed

  return (
    <div className="space-y-6">
      {/* ── Header ───────────────────────────────────────────────── */}
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <Link
            href="/bookings"
            className="text-text-secondary hover:text-text-primary flex items-center gap-1 text-sm transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Bookings
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-text-primary ref-number text-xl font-bold">
              {booking.booking_ref}
            </h1>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[booking.status] ?? 'bg-surface-sunken text-text-secondary border-border'}`}
            >
              {booking.status.replace('_', ' ')}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <InvoicePdfButton bookingId={id} />
          <LeasePdfButton bookingId={id} />
          <RoomTransferButton
            bookingId={id}
            currentRoomId={room?.id ?? ''}
            bookingStatus={booking.status}
          />
          <BookingActions
            bookingId={id}
            status={booking.status}
            paymentStatus={booking.payment_status}
            paidAmount={booking.paid_amount}
            canCancel={canCancelBooking}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ── Left column ──────────────────────────────────────── */}
        <div className="space-y-4">
          {/* Occupant */}
          <Card>
            <CardHeader>
              <CardTitle>Occupant</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {occupant ? (
                <Link href={`/occupants/${occupant.id}`} className="group flex items-center gap-3">
                  <div className="bg-brand-subtle text-brand flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
                    {occupant.photo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={occupant.photo_url}
                        alt=""
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      initials(`${occupant.first_name} ${occupant.last_name}`)
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-text-primary group-hover:text-brand font-medium transition-colors">
                      {occupant.first_name} {occupant.last_name}
                    </p>
                    <p className="text-text-tertiary text-xs">{occupant.phone ?? occupant.email}</p>
                    {occupant.student_id && (
                      <p className="ref-number text-text-disabled text-[11px]">
                        {occupant.student_id}
                      </p>
                    )}
                  </div>
                </Link>
              ) : (
                <p className="text-text-tertiary text-sm">No occupant linked</p>
              )}
            </CardContent>
          </Card>

          {/* Room */}
          <Card>
            <CardHeader>
              <CardTitle>Room</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              {room ? (
                <Link href={`/rooms/${room.id}`} className="group block">
                  <p className="text-text-primary group-hover:text-brand font-medium transition-colors">
                    Room {room.room_number}
                    {room.block ? ` · Block ${room.block}` : ''}
                    {room.floor != null ? ` · Floor ${room.floor}` : ''}
                  </p>
                  {category && (
                    <p className="text-text-secondary text-sm">
                      {category.name} · Capacity {category.capacity}
                    </p>
                  )}
                </Link>
              ) : connectRow?.connect_status ? (
                <div className="space-y-1">
                  {connectType && <p className="text-text-primary font-medium">{connectType.name}</p>}
                  <p className="text-text-secondary text-sm">
                    {connectRow.connect_status === 'acknowledged'
                      ? `In your booking system${connectRow.external_ref ? ` as ${connectRow.external_ref}` : ''}. The room is assigned there.`
                      : 'Waiting for your booking system to take this booking. The room is assigned there.'}
                  </p>
                </div>
              ) : (
                <p className="text-text-tertiary text-sm">No room assigned</p>
              )}
            </CardContent>
          </Card>

          {/* Dates */}
          <Card>
            <CardHeader>
              <CardTitle>Dates</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              <Row label="Check-in">{formatDate(booking.check_in_date)}</Row>
              <Row label="Check-out">
                {booking.check_out_date ? formatDate(booking.check_out_date) : '—'}
              </Row>
              {!isHotel && booking.semester && (
                <Row label="Semester" className="capitalize">
                  {booking.semester}
                </Row>
              )}
              {booking.actual_check_in && (
                <Row label="Actual check-in">{formatDate(booking.actual_check_in)}</Row>
              )}
              {booking.actual_check_out && (
                <Row label="Actual check-out">{formatDate(booking.actual_check_out)}</Row>
              )}
              <Row label="Source">
                <span className="capitalize">{booking.source.replace('_', ' ')}</span>
              </Row>
            </CardContent>
          </Card>
        </div>

        {/* ── Right column ─────────────────────────────────────── */}
        <div className="space-y-4 lg:col-span-2">
          {/* Financial summary */}
          <Card>
            <CardHeader>
              <CardTitle>Financial Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              <Row label="Rate">
                <span className="currency-amount">
                  {formatGHS(booking.rate_per_unit)}/{booking.rate_unit}
                </span>
              </Row>
              <Row label="Subtotal">
                <span className="currency-amount">{formatGHS(booking.total_amount)}</span>
              </Row>
              {booking.discount_amount > 0 && (
                <Row
                  label={`Discount${booking.discount_reason ? ` (${booking.discount_reason})` : ''}`}
                >
                  <span className="currency-amount text-success">
                    −{formatGHS(booking.discount_amount)}
                  </span>
                </Row>
              )}
              {booking.tax_amount > 0 && (
                <Row label="Tax">
                  <span className="currency-amount">{formatGHS(booking.tax_amount)}</span>
                </Row>
              )}
              <div className="border-border border-t pt-3">
                <Row label="Total">
                  <span className="currency-amount text-text-primary text-base font-bold">
                    {formatGHS(booking.final_amount)}
                  </span>
                </Row>
                <Row label="Paid">
                  <span className="currency-amount text-success">
                    {formatGHS(booking.paid_amount)}
                  </span>
                </Row>
                {isHotel && chargesOwed > 0 && (
                  <Row label="Unpaid charges">
                    <span className="currency-amount text-warning-fg">
                      {formatGHS(chargesOwed)}
                    </span>
                  </Row>
                )}
                {balance > 0 && (
                  <Row label="Balance due">
                    <span className="currency-amount text-danger font-semibold">
                      {formatGHS(balance)}
                    </span>
                  </Row>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Additional charges — hotel-only folio (minibar, laundry, etc.) */}
          {isHotel && (
            <Card>
              <CardHeader>
                <CardTitle>Additional Charges</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <BookingChargesCard
                  bookingId={id}
                  initialCharges={(charges ?? []) as any}
                  canEdit={!['checked_out', 'cancelled'].includes(booking.status)}
                />
              </CardContent>
            </Card>
          )}

          {/* Extend stay — hotel-only, with availability pre-check */}
          {isHotel && ['confirmed', 'checked_in'].includes(booking.status) && (
            <Card>
              <CardHeader>
                <CardTitle>Extend Stay</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <ExtendStayCard
                  bookingId={id}
                  currentCheckOut={booking.check_out_date}
                  status={booking.status}
                  ratePerUnit={booking.rate_per_unit}
                  rateUnit={booking.rate_unit}
                />
              </CardContent>
            </Card>
          )}

          {/* Payment history */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle>Payments</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {successPayments.length === 0 ? (
                <p className="text-text-tertiary py-4 text-center text-sm">
                  No payments recorded yet
                </p>
              ) : (
                <div className="divide-border divide-y">
                  {successPayments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between py-3">
                      <div>
                        <p className="text-text-primary text-sm font-medium">
                          {PAYMENT_METHOD_LABEL[p.method as keyof typeof PAYMENT_METHOD_LABEL] ??
                            p.method}
                        </p>
                        {p.reference && (
                          <p className="ref-number text-text-tertiary text-[11px]">{p.reference}</p>
                        )}
                        {p.paid_at && (
                          <p className="text-text-tertiary text-xs">{formatDate(p.paid_at)}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <p className="currency-amount text-success text-sm font-semibold">
                          +{formatGHS(p.amount)}
                        </p>
                        {canManagePayments && (
                          <ReversePaymentButton bookingId={id} paymentId={p.id} amount={p.amount} />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Record payment form (shown when balance > 0) */}
              {balance > 0 && booking.status !== 'cancelled' && (
                <div className="border-border mt-4 border-t pt-4">
                  <RecordPaymentForm
                    bookingId={id}
                    balance={balance}
                    paystackEnabled={paystackReady}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Payment plan */}
          <Card>
            <CardHeader>
              <CardTitle>Payment Plan</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <PaymentPlanCard
                bookingId={id}
                balance={balance}
                initialPlan={paymentPlan as any}
                paystackEnabled={paystackReady}
              />
            </CardContent>
          </Card>

          {/* Damage deposit */}
          <Card>
            <CardHeader>
              <CardTitle>Damage Deposit</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <DepositCard
                bookingId={id}
                occupantId={occupant?.id ?? ''}
                initialDeposit={deposit as any}
                paystackEnabled={paystackReady}
              />
            </CardContent>
          </Card>

          {/* Notes */}
          {booking.notes && (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <p className="text-text-secondary text-sm">{booking.notes}</p>
              </CardContent>
            </Card>
          )}

          {/* Cancellation info */}
          {booking.cancellation_reason && (
            <Card>
              <CardHeader>
                <CardTitle>Cancellation</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                <Row label="Cancelled">
                  {booking.cancelled_at ? formatDate(booking.cancelled_at) : '—'}
                </Row>
                <div>
                  <p className="text-text-tertiary text-xs">Reason</p>
                  <p className="text-text-secondary mt-0.5 text-sm">
                    {booking.cancellation_reason}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function Row({
  label,
  children,
  className,
}: {
  label: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className="flex items-start justify-between gap-2">
      <p className="text-text-tertiary shrink-0 text-xs">{label}</p>
      <div className={`text-text-primary text-right text-sm ${className ?? ''}`}>{children}</div>
    </div>
  )
}
