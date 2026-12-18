/**
 * Extras a guest paid on the spot (booking_charges with paid = true) as rows
 * for their payment history. They have no booking_payments row, so without
 * this the history left them out. Unpaid extras ("pay later") are added to
 * the bill instead and are not payments.
 */
export interface ChargeRow {
  id: string
  description: string
  amount: number
  payment_method: string | null
  paid: boolean
  created_at: string
}

export function paidExtrasAsPayments(charges: ChargeRow[] | null | undefined) {
  return (charges ?? [])
    .filter((c) => c.paid && c.amount > 0)
    .map((c) => ({
      id: `charge-${c.id}`,
      amount: c.amount,
      method: c.payment_method ?? 'cash',
      status: 'success' as const,
      paid_at: c.created_at,
      created_at: c.created_at,
      reference: c.description,
      paystack_reference: null,
      rejected_reason: null,
    }))
}
