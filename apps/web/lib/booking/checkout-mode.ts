/**
 * How a guest pays for a booking made on a public booking page.
 *
 * The owner picks "online" or "pay at the property" (Settings → Public
 * Listing), but online payment only works once the property has connected
 * a Paystack payout account (Settings → Payouts). Until then an "online"
 * booking had nothing to pay with: it sat as pending_payment and the hold
 * sweep cancelled it 30 minutes later without anyone knowing. So the mode a
 * guest actually gets is online only when Paystack can take the money.
 */
export type CheckoutMode = 'online' | 'pay_at_property'

export function checkoutMode(
  tenant: { booking_payment_mode?: string | null; paystack_subaccount_code?: string | null },
  paystackConfigured: boolean = !!process.env.PAYSTACK_SECRET_KEY,
): CheckoutMode {
  if (tenant.booking_payment_mode === 'pay_at_hostel') return 'pay_at_property'
  if (!paystackConfigured || !tenant.paystack_subaccount_code) return 'pay_at_property'
  return 'online'
}
