/**
 * Display labels for accounting enums (display only; stored values are
 * unchanged). Unknown keys fall back to a sentence-case version of the key.
 */
import { humanizeStatus } from '@/lib/status'

const SOURCE_LABELS: Record<string, string> = {
  booking_payment: 'Payment',
  room_payment: 'Room payment',
  payment: 'Payment',
  booking_charge: 'Booking charge',
  folio_charge: 'Folio charge',
  damage_deposit: 'Damage deposit',
  deposit: 'Deposit',
  refund: 'Refund',
  booking_refund: 'Refund',
  payroll: 'Payroll',
  expense: 'Expense',
  manual: 'Manual',
  bank_reconciliation: 'Bank reconciliation',
  supplier_bill: 'Supplier bill',
  supplier_payment: 'Bill payment',
  depreciation: 'Depreciation',
  fx_revaluation: 'FX revaluation',
  recurring: 'Recurring',
  period_close: 'Month close',
  food_order: 'Food order',
  pos_sale: 'Sale',
  walkin_sale: 'Sale',
  airbnb: 'Airbnb',
}

export function sourceLabel(source: string | null | undefined): string {
  if (!source) return 'Other'
  return SOURCE_LABELS[source] ?? humanizeStatus(source)
}

/** Sources offered in the journal filter (same ids the old filter used). */
export const JOURNAL_FILTER_SOURCES = [
  'booking_payment',
  'payroll',
  'expense',
  'refund',
  'manual',
  'bank_reconciliation',
] as const

const METHOD_LABELS: Record<string, string> = {
  cash: 'Cash',
  momo: 'Mobile money',
  mobile_money: 'Mobile money',
  bank: 'Bank transfer',
  bank_transfer: 'Bank transfer',
  bank_draft: 'Bank draft',
  card: 'Card',
  cheque: 'Cheque',
  paystack: 'Paystack',
  other: 'Other',
}

export function methodLabel(method: string | null | undefined): string {
  if (!method) return '—'
  return METHOD_LABELS[method] ?? humanizeStatus(method)
}

export function enumLabel(v: string | null | undefined): string {
  if (!v) return '—'
  return humanizeStatus(v)
}
