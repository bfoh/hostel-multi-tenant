import type { Metadata } from 'next'
import { createAdminClient } from '@/lib/supabase/admin'
import { getOccupantSession } from '@/lib/auth/occupant-session'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2, Receipt, ChevronRight } from 'lucide-react'
import { PayNowButton } from '@/components/occupant-portal/pay-now-button'
import { BankDepositSection } from '@/components/occupant-portal/bank-deposit-section'
import { PortalPageHeader, PortalSection, paymentMethodLabel, portalListCls } from '@/components/occupant-portal/page-header'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { formatDateRange, formatDateTime } from '@/lib/format'
import { paidExtrasAsPayments } from '@/lib/occupant/paid-extras'

export const metadata: Metadata = { title: 'Payments · My Portal' }

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ pay?: string }> }) {
  const session = await getOccupantSession()
  if (!session) redirect('/occupant-portal')

  const { occupantId, tenantId, tenantColor: color } = session
  const sp     = await searchParams
  const payMsg = sp.pay
  const awaiting = payMsg === 'pending'

  const admin = createAdminClient()

  // Is the hostel able to take online payments? (subaccount connected)
  // Also fetch bank deposit details for the BankDepositSection.
  const { data: tenantRow } = await admin
    .from('tenants')
    .select('paystack_subaccount_code, bank_name, bank_branch, bank_account_name, bank_account_number, bank_swift_code, bank_instructions, bank_deposits_enabled')
    .eq('id', tenantId)
    .single()
  const payEnabled = !!(tenantRow as any)?.paystack_subaccount_code
  const bankDepositsEnabled = !!(tenantRow as any)?.bank_deposits_enabled

  // Fetch bookings + payments
  const { data: bookingsRaw } = await admin
    .from('bookings')
    .select(`
      id, booking_ref, status, final_amount, paid_amount, check_in_date, check_out_date,
      rooms(room_number, block),
      booking_payments(id, amount, method, reference, paystack_reference, paid_at, status, notes, draft_file_path, draft_number, draft_bank_name, rejected_reason, created_at),
      booking_charges(id, description, amount, payment_method, paid, created_at)
    `)
    .eq('occupant_id', occupantId)
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })
    .limit(20)

  const bookings = bookingsRaw ?? []

  // Find active/upcoming booking for pay-now CTA
  const featured = bookings.find(b => b.status === 'checked_in') ??
                   bookings.find(b => b.status === 'confirmed') ??
                   bookings.find(b => b.status === 'pending_payment') ??
                   null

  const featuredBalance = featured ? featured.final_amount - featured.paid_amount : 0
  const room = featured ? (Array.isArray(featured.rooms) ? featured.rooms[0] : featured.rooms) as any : null

  // Pending bank-draft on the featured booking (at most one per booking — DB-enforced)
  const featuredPayments = featured
    ? (Array.isArray(featured.booking_payments) ? featured.booking_payments : (featured.booking_payments ? [featured.booking_payments] : []))
    : []
  const pendingDraft = (featuredPayments as any[]).find(
    (p) => p.method === 'bank_draft' && p.status === 'pending',
  ) ?? null

  // Flatten all payments sorted by date desc.
  // Use paid_at when available (success rows); fall back to created_at for
  // pending/rejected bank drafts which have no paid_at yet.
  const allPayments = bookings.flatMap(b => {
    const pmts = Array.isArray(b.booking_payments) ? b.booking_payments : (b.booking_payments ? [b.booking_payments] : [])
    // Extras paid on the spot (food, laundry…) have no booking_payments row,
    // so they used to be missing here although the guest paid them.
    const charges = Array.isArray((b as any).booking_charges) ? (b as any).booking_charges : []
    const paidExtras = paidExtrasAsPayments(charges)
    return [...pmts, ...paidExtras].map((p: any) => ({ ...p, booking_ref: b.booking_ref, booking: b }))
  }).sort((a, b) => {
    const ta = new Date(a.paid_at ?? a.created_at ?? 0).getTime()
    const tb = new Date(b.paid_at ?? b.created_at ?? 0).getTime()
    return tb - ta
  })

  // ── What's owed, across every booking already loaded ───────────────
  const roomOf   = (b: any) => (Array.isArray(b.rooms) ? b.rooms[0] : b.rooms) as any
  const roomName = (b: any) => { const r = roomOf(b); return `Room ${r?.room_number ?? '—'}` }
  const stayOf   = (b: any) => formatDateRange(b.check_in_date, b.check_out_date)
  const dueOf    = (b: any) => Math.max(0, b.final_amount - b.paid_amount)
  const owing    = bookings.filter(b => b.status !== 'cancelled' && dueOf(b) > 0)
  const totalDue = owing.reduce((sum, b) => sum + dueOf(b), 0)
  // Pay the current stay first if it owes; otherwise the first booking that does.
  const payTarget: any = featured && featuredBalance > 0 ? featured : owing[0] ?? null
  const payTargetBalance = payTarget ? dueOf(payTarget) : 0
  const targetPayments = payTarget
    ? (Array.isArray(payTarget.booking_payments) ? payTarget.booking_payments : (payTarget.booking_payments ? [payTarget.booking_payments] : []))
    : []
  const targetDraft = payTarget === featured
    ? pendingDraft
    : (targetPayments as any[]).find((p) => p.method === 'bank_draft' && p.status === 'pending') ?? null
  void room

  const payState = (b: any) =>
    b.status === 'cancelled' ? 'cancelled' : dueOf(b) <= 0 ? 'paid' : b.paid_amount > 0 ? 'partial' : 'unpaid'

  return (
    <div className="space-y-6">
      <PortalPageHeader title="Payments" description="What you owe, what you’ve paid, and how to pay." className="mb-0" />

      {/* ── Result of a payment attempt ──────────────────────── */}
      {payMsg === 'success' && (
        <Alert tone="success" title="Payment received">Thank you. It’s been added to your account.</Alert>
      )}
      {payMsg === 'resolution' && (
        <Alert tone="warning" title="Payment received, but needs a review">
          This booking had already been cancelled. Reception has been told and will contact you about restoring it or refunding you.
        </Alert>
      )}
      {/* "pending" comes from the mobile-money fix (fix/calculations): Paystack
          returned before the guest approved the prompt on their phone. */}
      {/* ?pay=pending: the Pay button itself shows "Waiting for approval" and "Check again". */}
      {payMsg === 'failed' && (
        <Alert tone="danger" title="Payment didn’t go through">
          Nothing was taken from your account. You can try again below, or pay at reception.
        </Alert>
      )}
      {payMsg === 'error' && (
        <Alert tone="warning" title="We couldn’t confirm your payment">If money left your account, contact reception and they’ll sort it out.</Alert>
      )}

      {/* ── Balance ──────────────────────────────────────────── */}
      {bookings.length === 0 ? (
        <section className="rounded-xl border border-border bg-surface">
          <EmptyState
            icon={<Receipt />}
            title="Nothing to pay"
            description="You don’t have a booking yet. When the property books you a room, its fees show here."
          />
        </section>
      ) : (
        <section aria-labelledby="balance-h" className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
          <div className="p-4">
            <h2 id="balance-h" className="font-sans text-[13px] font-semibold text-text-secondary">
              {totalDue > 0 ? 'Total to pay' : 'Balance'}
            </h2>
            {totalDue > 0 ? (
              <>
                <p className="mt-0.5 text-[32px] font-semibold leading-10 tracking-[-0.02em] text-text-primary">
                  <Money value={totalDue} />
                </p>
                {owing.length === 1 ? (
                  <p className="mt-1 text-[13px] leading-[18px] text-text-secondary">
                    {roomName(owing[0])} · {stayOf(owing[0])}
                    <span className="block text-text-tertiary">Booking {owing[0].booking_ref}</span>
                  </p>
                ) : (
                  <ul role="list" className="mt-2 space-y-1 text-[13px] leading-[18px] text-text-secondary">
                    {owing.map(b => (
                      <li key={b.id} className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0">{roomName(b)} · {stayOf(b)}</span>
                        <Money value={dueOf(b)} className="shrink-0 text-text-primary" />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <>
                <p className="mt-1 flex items-center gap-2 text-[20px] font-semibold text-success">
                  <CheckCircle2 className="size-5" aria-hidden="true" /> Paid in full
                </p>
                <p className="mt-1 text-[13px] text-text-secondary">Nothing is owed on any of your bookings.</p>
              </>
            )}
          </div>

          {payTarget && payTargetBalance > 0 && (
            <div className="border-t border-border-muted bg-surface-raised p-4">
              {payEnabled ? (
                <>
                  {owing.length > 1 && (
                    <p className="mb-3 text-[13px] text-text-secondary">
                      Each booking is paid on its own. Start with {roomName(payTarget)} ({payTarget.booking_ref}).
                    </p>
                  )}
                  <PayNowButton bookingId={payTarget.id} balance={payTargetBalance} color={color} waiting={awaiting} />
                </>
              ) : (
                <div>
                  <p className="text-[15px] font-semibold text-text-primary">Pay at reception</p>
                  <p className="mt-0.5 text-[13px] text-text-secondary">
                    This property doesn’t take online payments yet{bankDepositsEnabled ? '. You can also pay by bank deposit below.' : '.'}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ── Bank deposit ─────────────────────────────────────── */}
      {payTarget && bankDepositsEnabled && (
        <BankDepositSection
          bookingId={payTarget.id}
          balance={payTargetBalance}
          bankDetails={{
            bank_name:           (tenantRow as any)?.bank_name           ?? null,
            bank_branch:         (tenantRow as any)?.bank_branch         ?? null,
            bank_account_name:   (tenantRow as any)?.bank_account_name   ?? null,
            bank_account_number: (tenantRow as any)?.bank_account_number ?? null,
            bank_swift_code:     (tenantRow as any)?.bank_swift_code     ?? null,
            bank_instructions:   (tenantRow as any)?.bank_instructions   ?? null,
          }}
          pending={targetDraft ? {
            id:           targetDraft.id,
            amount:       targetDraft.amount,
            draft_number: targetDraft.draft_number ?? null,
            created_at:   targetDraft.created_at,
          } : null}
          color={color}
        />
      )}

      {/* ── Every booking's account ──────────────────────────── */}
      {bookings.length > 0 && (
        <PortalSection title="Your bookings">
          <ul role="list" className={portalListCls}>
            {bookings.map(b => {
              const r   = roomOf(b)
              const due = dueOf(b)
              return (
                <li key={b.id}>
                  <Link
                    href={`/occupant-portal/invoices/${b.id}`}
                    aria-label={`${roomName(b)}, ${b.booking_ref}: open invoice`}
                    className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken focus-visible:outline-offset-[-2px]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-3">
                        <span className="min-w-0 text-[15px] font-medium leading-5 text-text-primary">
                          {roomName(b)}
                          <span className="font-normal text-text-tertiary"> · {b.booking_ref}</span>
                        </span>
                        <StatusBadge status={payState(b)} label={payState(b) === 'unpaid' ? 'Not paid' : undefined} className="shrink-0" />
                      </span>
                      {due > 0 && (
                        <span className="mt-0.5 block text-[13px] font-medium leading-[18px] text-text-primary"><Money value={due} /> left to pay</span>
                      )}
                      <span className="block text-[13px] leading-[18px] text-text-tertiary">{stayOf(b)}</span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-text-placeholder" aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </PortalSection>
      )}

      {/* ── History ──────────────────────────────────────────── */}
      <PortalSection title="Payment history">
        {allPayments.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface">
            <EmptyState size="sm" icon={<Receipt />} title="No payments yet" description="Payments you make, online or at reception, will appear here." />
          </div>
        ) : (
          <ul role="list" className={portalListCls}>
            {/* The attempt the guest just made: not recorded until approved. */}
            {awaiting && payTarget && payTargetBalance > 0 && (
              <li className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 text-[15px] font-medium leading-5 text-text-primary">Mobile money</p>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[15px] font-medium leading-5 text-text-secondary"><Money value={payTargetBalance} /></span>
                    <StatusBadge status="pending" label="Waiting for approval" />
                  </span>
                </div>
                <p className="mt-0.5 text-[13px] leading-[18px] text-text-secondary">{roomName(payTarget)} · {stayOf(payTarget)}</p>
                <p className="text-[13px] leading-[18px] text-text-tertiary">Just now</p>
              </li>
            )}
            {allPayments.map((p: any) => {
                            const isPending  = p.status === 'pending'
              const isRejected = p.status === 'failed'
              const ts         = p.paid_at ?? p.created_at
              const ref        = p.reference ?? p.paystack_reference
              // Extras paid at the property arrive as charge rows; their 'reference' is the description.
              const isExtra    = String(p.id).startsWith('charge-')
              return (
                <li key={p.id} className="px-4 py-3">
                  {/* Method and amount share the top line; the details run full width below. */}
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 text-[15px] font-medium leading-5 text-text-primary">{paymentMethodLabel(p.method)}</p>
                    {/* Successful payments need no badge: only exceptions get one. */}
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className={isRejected ? 'text-[15px] font-medium leading-5 text-text-tertiary line-through' : 'text-[15px] font-medium leading-5 text-text-primary'}><Money value={p.amount} /></span>
                      {isPending  && <StatusBadge status="pending" label="Being checked" />}
                      {isRejected && <StatusBadge status="rejected" />}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[13px] leading-[18px] text-text-secondary">
                    {roomName(p.booking)} · {stayOf(p.booking)}
                  </p>
                  <p className="text-[13px] leading-[18px] text-text-tertiary">
                    {ts ? formatDateTime(ts) : '—'}{ref && <> · <span className={isExtra ? undefined : 'break-all'}>{isExtra ? `Extras: ${ref}` : `Ref. ${ref}`}</span></>}
                  </p>
                  {isRejected && p.rejected_reason && (
                    <p className="mt-1 text-[13px] text-danger">Rejected: {p.rejected_reason}</p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        <p className="pt-1 text-[13px] text-text-tertiary">
          Cash paid at reception can take a few minutes to show. If something looks wrong, message the property.
        </p>
      </PortalSection>
    </div>
  )
}
