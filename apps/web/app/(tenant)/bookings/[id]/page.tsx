import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { headers } from 'next/headers'
import { Banknote, Building2, ChevronRight, Mail, Phone, CreditCard, ReceiptText, Smartphone, StickyNote, Wallet } from 'lucide-react'

import { getBookingById } from '@/lib/data/bookings'
import { formatDate, formatDateRange } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Money } from '@/components/ui/money'
import { DescriptionList } from '@/components/ui/description-list'
import { ListRow } from '@/components/ui/list-row'
import { Alert, Progress } from '@/components/ui/feedback'
import { StickyActionBar } from '@/components/ui/mobile-nav'
import { BookingActions } from '@/components/bookings/booking-actions'
import { RecordPaymentDialog } from '@/components/bookings/record-payment-form'
import { ReversePaymentButton } from '@/components/bookings/reverse-payment-button'
import { PaymentPlanCard } from '@/components/bookings/payment-plan-card'
import { DepositCard } from '@/components/bookings/deposit-card'
import { BookingChargesCard } from '@/components/bookings/booking-charges-card'
import { ExtendStayCard } from '@/components/bookings/extend-stay-card'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { getServerTenantId, getServerBusinessType } from '@/lib/auth/tenant'
import { signedDocumentPath } from '@/lib/documents/link'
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

const SOURCE_LABEL: Record<string, string> = {
  online: 'Online',
  direct: 'Direct',
  walk_in: 'Walk-in',
  phone: 'Phone',
  referral: 'Referral',
  agent: 'Agent',
  marketplace: 'Marketplace',
}

const sentence = (s: string) => {
  const t = s.replace(/_/g, ' ').trim()
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase()
}

function methodIcon(method: string) {
  if (method.startsWith('momo')) return <Smartphone aria-hidden="true" />
  if (method === 'cash') return <Banknote aria-hidden="true" />
  if (method === 'card') return <CreditCard aria-hidden="true" />
  if (method === 'bank_transfer' || method === 'bank_draft' || method === 'cheque') return <Building2 aria-hidden="true" />
  return <Wallet aria-hidden="true" />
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

  // ── Presentation only ─────────────────────────────────────────
  const guestName = occupant
    ? [occupant.first_name, occupant.last_name].filter(Boolean).join(' ')
    : null
  const canRecordPayment = balance > 0 && booking.status !== 'cancelled'
  const hasBarAction =
    canRecordPayment || ['pending_payment', 'confirmed', 'checked_in'].includes(booking.status)
  const paidPct = booking.final_amount > 0
    ? Math.min(100, (booking.paid_amount / booking.final_amount) * 100)
    : 0
  const received = successPayments.reduce((s, p) => s + p.amount, 0)
  const roomLabel = room
    ? `Room ${room.room_number}`
    : connectType?.name ?? null

  const actionProps = {
    bookingId: id,
    status: booking.status,
    paymentStatus: booking.payment_status,
    paidAmount: booking.paid_amount,
    canCancel: canCancelBooking,
    currentRoomId: room?.id ?? '',
    balance,
    paystackEnabled: paystackReady,
    // Signed, so the PDFs also open in the phone's browser from the app.
    invoiceHref: tenantId ? await signedDocumentPath(`/api/bookings/${id}/invoice`, tenantId) : `/api/bookings/${id}/invoice`,
    leaseHref: tenantId ? await signedDocumentPath(`/api/bookings/${id}/lease`, tenantId) : `/api/bookings/${id}/lease`,
  }

  const moneyRows = [
    {
      label: 'Rate',
      value: (
        <>
          <Money value={booking.rate_per_unit} />
          <span className="text-text-tertiary"> / {booking.rate_unit}</span>
        </>
      ),
    },
    ...(booking.total_amount !== booking.final_amount || booking.discount_amount > 0 || booking.tax_amount > 0
      ? [{ label: 'Subtotal', value: <Money value={booking.total_amount} /> }]
      : []),
    ...(booking.discount_amount > 0
      ? [{
          label: booking.discount_reason ? `Discount · ${booking.discount_reason}` : 'Discount',
          value: <Money value={-booking.discount_amount} />,
        }]
      : []),
    ...(booking.tax_amount > 0 ? [{ label: 'Tax', value: <Money value={booking.tax_amount} /> }] : []),
    { label: 'Total', value: <Money value={booking.final_amount} className="font-medium" /> },
    { label: 'Paid', value: <Money value={booking.paid_amount} /> },
    ...(isHotel && chargesOwed > 0
      ? [{ label: 'Unpaid charges', value: <Money value={chargesOwed} /> }]
      : []),
  ]

  // Rows that go somewhere are whole-row links (44 px), not small inline text links.
  const stayLinkRows: LinkRowItem[] = room
    ? [{ label: 'Room', value: `${room.room_number}${room.block ? ` · Block ${room.block}` : ''}`, href: `/rooms/${room.id}` }]
    : []
  const stayRows = [
    ...(!room ? [{ label: 'Room', value: connectType?.name ?? 'Not assigned' }] : []),
    ...(category
      ? [{
          label: 'Room type',
          value: category.capacity != null ? `${category.name} · sleeps ${category.capacity}` : category.name,
        }]
      : []),
    ...(room?.floor != null ? [{ label: 'Floor', value: room.floor }] : []),
    { label: 'Check-in', value: formatDate(booking.check_in_date) },
    { label: 'Check-out', value: booking.check_out_date ? formatDate(booking.check_out_date) : 'Open-ended' },
    ...(booking.actual_check_in ? [{ label: 'Arrived', value: formatDate(booking.actual_check_in) }] : []),
    ...(booking.actual_check_out ? [{ label: 'Left', value: formatDate(booking.actual_check_out) }] : []),
    ...(!isHotel && booking.semester ? [{ label: 'Semester', value: sentence(booking.semester) }] : []),
    ...(!isHotel && booking.academic_year ? [{ label: 'Academic year', value: booking.academic_year }] : []),
    { label: 'Source', value: SOURCE_LABEL[booking.source] ?? sentence(booking.source) },
    ...(booking.created_at ? [{ label: 'Booked', value: formatDate(booking.created_at) }] : []),
  ]

  const guestLinkRows: LinkRowItem[] = occupant
    ? [
        ...(occupant.phone ? [{ label: 'Phone', value: occupant.phone, href: `tel:${occupant.phone.replace(/\s/g, '')}`, external: true, icon: 'phone' as const }] : []),
        ...(occupant.email ? [{ label: 'Email', value: occupant.email, href: `mailto:${occupant.email}`, external: true, icon: 'mail' as const }] : []),
      ]
    : []
  const guestRows = occupant
    ? [
        ...(occupant.student_id ? [{ label: 'Student ID', value: <span className="num">{occupant.student_id}</span> }] : []),
        ...(occupant.institution ? [{ label: 'School', value: occupant.institution }] : []),
        ...(occupant.programme ? [{ label: 'Programme', value: occupant.year_of_study ? `${occupant.programme} · year ${occupant.year_of_study}` : occupant.programme }] : []),
      ]
    : []

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Bookings', href: '/bookings' }, { label: booking.booking_ref }]}
        title={guestName ?? booking.booking_ref}
        meta={
          <>
            <StatusBadge status={booking.status} />
            {booking.status !== 'cancelled' &&
              !(booking.status === 'pending_payment' && booking.payment_status === 'unpaid') && (
                <StatusBadge status={booking.payment_status} domain="payment" />
              )}
          </>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-1.5">
            <span className="font-mono text-[13px] text-text-secondary">{booking.booking_ref}</span>
            {roomLabel && <><span aria-hidden="true" className="text-text-placeholder">·</span><span>{roomLabel}</span></>}
            <span aria-hidden="true" className="text-text-placeholder">·</span>
            <span>
              {booking.check_out_date
                ? formatDateRange(booking.check_in_date, booking.check_out_date)
                : `From ${formatDate(booking.check_in_date)}`}
            </span>
          </span>
        }
        actions={<BookingActions {...actionProps} placement="header" />}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[auto_1fr]">
        {/* ── Money summary: top on phones, top of the side panel on desktop ── */}
        <Card className="lg:col-start-2 lg:row-start-1">
          <CardContent className="space-y-4">
            <div>
              <p className="text-[13px] text-text-secondary">
                {balance > 0 ? 'Balance due' : balance < 0 ? 'Overpaid' : 'Balance'}
              </p>
              <p className="mt-0.5 font-display text-[28px] font-semibold leading-9 tracking-[-0.02em] text-text-primary">
                <Money value={Math.abs(balance)} />
              </p>
              {balance <= 0 && booking.final_amount > 0 && (
                <p className="text-[13px] text-text-tertiary">Paid in full</p>
              )}
            </div>
            {booking.final_amount > 0 && (
              <div className="space-y-1.5">
                <Progress value={paidPct} tone={balance <= 0 ? 'success' : 'brand'} size="sm" />
                <p className="text-[13px] text-text-tertiary">
                  <Money value={booking.paid_amount} className="text-text-secondary" /> of{' '}
                  <Money value={booking.final_amount} className="text-text-secondary" /> paid
                </p>
              </div>
            )}
            <div className="border-t border-border-muted pt-4">
              <DescriptionList items={moneyRows} />
            </div>
          </CardContent>
        </Card>

        {/* ── Main column ── */}
        <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {booking.cancellation_reason && (
            <Alert tone="neutral" title={`Cancelled${booking.cancelled_at ? ` on ${formatDate(booking.cancelled_at)}` : ''}`}>
              {booking.cancellation_reason}
            </Alert>
          )}

          {!room && connectRow?.connect_status && (
            <Alert tone="info" title={connectType?.name ?? 'Room assigned in your booking system'}>
              {connectRow.connect_status === 'acknowledged'
                ? `In your booking system${connectRow.external_ref ? ` as ${connectRow.external_ref}` : ''}. The room is assigned there.`
                : 'Waiting for your booking system to take this booking. The room is assigned there.'}
            </Alert>
          )}

          {/* Payments */}
          {successPayments.length === 0 ? (
            <Card>
              <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-text-tertiary">
                  <ReceiptText className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-medium text-text-primary">No payments yet</h2>
                  <p className="text-[13px] text-text-tertiary">Payments you record or receive online show here.</p>
                </div>
                {canRecordPayment && (
                  <RecordPaymentDialog
                    bookingId={id}
                    balance={balance}
                    paystackEnabled={paystackReady}
                    variant="secondary"
                    size="sm"
                    label="Record"
                    className="max-md:h-11"
                  />
                )}
              </div>
            </Card>
          ) : (
            <Card>
              <CardHeader
                actions={canRecordPayment ? (
                  <RecordPaymentDialog
                    bookingId={id}
                    balance={balance}
                    paystackEnabled={paystackReady}
                    variant="secondary"
                    size="sm"
                    className="max-md:h-11"
                    label={<><span className="sm:hidden">Record</span><span className="max-sm:hidden">Record payment</span></>}
                  />
                ) : undefined}
              >
                <CardTitle as="h2">Payments</CardTitle>
                <CardDescription>
                  {successPayments.length} {successPayments.length === 1 ? 'payment' : 'payments'} ·{' '}
                  <Money value={received} /> received
                </CardDescription>
              </CardHeader>
              <ul role="list" className="mt-3 divide-y divide-border-muted border-t border-border-muted">
                {successPayments.map((p) => (
                  <ListRow
                    key={p.id}
                    className="sm:px-5"
                    leading={
                      <span className="flex size-9 items-center justify-center rounded-full bg-surface-sunken text-text-secondary [&>svg]:size-4">
                        {methodIcon(p.method)}
                      </span>
                    }
                    title={PAYMENT_METHOD_LABEL[p.method as keyof typeof PAYMENT_METHOD_LABEL] ?? sentence(p.method)}
                    subtitle={
                      <>
                        {p.paid_at ? formatDate(p.paid_at) : 'Date not recorded'}
                        {p.reference && (
                          <span className="max-sm:hidden">
                            {' · '}
                            <span className="font-mono text-[13px]">{p.reference}</span>
                          </span>
                        )}
                      </>
                    }
                    trailing={<Money value={p.amount} />}
                    control={canManagePayments ? (
                      <ReversePaymentButton bookingId={id} paymentId={p.id} amount={p.amount} />
                    ) : undefined}
                  />
                ))}
              </ul>
            </Card>
          )}

          {/* Payment plan */}
          <PaymentPlanCard
            bookingId={id}
            balance={balance}
            initialPlan={paymentPlan as any}
            paystackEnabled={paystackReady}
          />

          {/* Additional charges — hotel-only folio (minibar, laundry, etc.) */}
          {isHotel && (
            <Card>
              <CardHeader>
                <CardTitle as="h2">Additional charges</CardTitle>
                <CardDescription>Minibar, laundry and other extras on the guest’s bill.</CardDescription>
              </CardHeader>
              <CardContent>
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
                <CardTitle as="h2">Extend stay</CardTitle>
              </CardHeader>
              <CardContent>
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

          {/* Damage deposit */}
          <DepositCard
            bookingId={id}
            occupantId={occupant?.id ?? ''}
            initialDeposit={deposit as any}
            paystackEnabled={paystackReady}
          />

          {/* Notes */}
          {booking.notes && (
            <Card>
              <CardHeader>
                <CardTitle as="h2" className="flex items-center gap-2">
                  <StickyNote className="size-4 text-text-tertiary" aria-hidden="true" />
                  Notes
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-2 sm:pt-2">
                <p className="whitespace-pre-line text-sm leading-6 text-text-secondary">{booking.notes}</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* ── Side panel: guest and stay ── */}
        <div className="space-y-6 lg:col-start-2 lg:row-start-2 lg:self-start">
          <Card>
            <CardHeader>
              <CardTitle as="h2">Guest</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {occupant ? (
                <>
                  <Link
                    href={`/occupants/${occupant.id}`}
                    className="group -mx-2 flex min-h-12 items-center gap-3 rounded-md px-2 py-1 transition-colors duration-fast hover:bg-surface-raised focus-visible:outline-offset-[-2px]"
                  >
                    <Avatar name={guestName ?? ''} src={occupant.photo_url} size="lg" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-text-primary group-hover:underline underline-offset-4">
                        {guestName}
                      </span>
                      <span className="block text-[13px] text-brand-text">View profile</span>
                    </span>
                  </Link>
                  {(guestLinkRows.length > 0 || guestRows.length > 0) && (
                    <div className="divide-y divide-border-muted">
                      {guestLinkRows.map((r) => <LinkRow key={r.label} {...r} />)}
                      {guestRows.length > 0 && <DescriptionList items={guestRows} className="pt-2.5" />}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-text-tertiary">No guest linked to this booking.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle as="h2">Stay</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-border-muted">
                {stayLinkRows.map((r) => <LinkRow key={r.label} {...r} />)}
                <DescriptionList items={stayRows} className={stayLinkRows.length > 0 ? 'pt-2.5' : undefined} />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {hasBarAction && (
        <>
          <div className="h-20 sm:hidden" aria-hidden="true" />
          <div className="sm:hidden">
            <StickyActionBar aboveTabBar>
              <BookingActions {...actionProps} placement="bar" />
            </StickyActionBar>
          </div>
        </>
      )}
    </>
  )
}

type LinkRowItem = { label: string; value: string; href: string; external?: boolean; icon?: 'phone' | 'mail' }

/** A detail row that is itself the link: label left, value right, 44 px tall. */
function LinkRow({ label, value, href, external, icon }: LinkRowItem) {
  const Icon = icon === 'phone' ? Phone : icon === 'mail' ? Mail : ChevronRight
  const cls =
    'group flex min-h-11 items-center justify-between gap-4 py-1.5 text-sm transition-colors duration-fast focus-visible:outline-offset-2 [&:hover_.lr-v]:underline'
  const inner = (
    <>
      <span className="shrink-0 text-text-tertiary">{label}</span>
      <span className="flex min-w-0 items-center gap-1.5 text-right font-medium text-brand-text">
        <span className={cn('lr-v min-w-0 break-all underline-offset-4', icon === 'phone' && 'num')}>{value}</span>
        <Icon className="size-4 shrink-0 text-text-tertiary group-hover:text-brand-text" aria-hidden="true" />
      </span>
    </>
  )
  return external ? (
    <a href={href} className={cls}>{inner}</a>
  ) : (
    <Link href={href} className={cls}>{inner}</Link>
  )
}
