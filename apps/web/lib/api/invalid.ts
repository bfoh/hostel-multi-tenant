import { NextResponse } from 'next/server'
import type { ZodError } from 'zod'

/**
 * Words people use for our field names. Anything not listed is turned from
 * snake_case or camelCase into plain lower-case words.
 */
const LABELS: Record<string, string> = {
  phone: 'phone number',
  guest_phone: 'phone number',
  contact_phone: 'phone number',
  email: 'email address',
  guest_email: 'email address',
  contact_email: 'email address',
  first_name: 'first name',
  firstName: 'first name',
  last_name: 'last name',
  lastName: 'last name',
  room_id: 'room',
  occupant_id: 'guest',
  check_in_date: 'check-in date',
  check_out_date: 'check-out date',
  discount_amount: 'discount',
  amount: 'amount',
  method: 'payment method',
}

function label(key: string): string {
  return LABELS[key] ?? key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase().trim()
}

function joinWords(items: string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

/** A sentence a person can act on, naming the fields that need fixing. */
export function invalidMessage(error: ZodError): string {
  const fields: string[] = []
  for (const issue of error.issues) {
    // The last named part of the path: guest.phone → phone, payments.0.amount → amount.
    const key = [...issue.path].reverse().find((p): p is string => typeof p === 'string')
    if (!key) continue
    const name = label(key)
    if (!fields.includes(name)) fields.push(name)
  }
  if (fields.length === 0) return 'Some details are missing or not valid. Please check the form and try again.'
  return `Please check the ${joinWords(fields.slice(0, 4))}, then try again.`
}

/**
 * The 422 every API route sends when the request body fails validation.
 * `error` is always a sentence, so screens can show it as it is; `fields`
 * keeps the per-field messages for forms that mark the fields themselves.
 */
export function invalidRequest(error: ZodError, status = 422) {
  return NextResponse.json(
    { error: invalidMessage(error), fields: error.flatten().fieldErrors },
    { status },
  )
}
