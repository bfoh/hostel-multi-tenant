import { z } from 'zod'

/**
 * What Settings → Rates may write to rate_overrides. Guests see the name
 * next to a discount, so it is required and short; a percentage discount
 * can't pass 100%; the range must run forwards. Only these fields are ever
 * written: tenant_id comes from the session, never the body.
 */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

const fields = {
  name: z.string().trim().min(1, 'Give the rate a name').max(80, 'Keep the name under 80 characters'),
  category_id: z.string().uuid().nullable(),
  rate_type: z.enum(['fixed', 'percent_add', 'percent_off']),
  value: z.number().finite().min(0, 'The value can’t be negative').max(10_000_000),
  starts_on: z.string().regex(ISO_DATE, 'Choose a start date'),
  ends_on: z.string().regex(ISO_DATE, 'Choose an end date'),
  is_active: z.boolean(),
  notes: z.string().trim().max(500).nullable(),
}

type Checked = { rate_type?: string; value?: number; starts_on?: string; ends_on?: string }

function checkRules(d: Checked, ctx: z.RefinementCtx) {
  if (d.rate_type === 'percent_off' && d.value !== undefined && d.value > 100) {
    ctx.addIssue({ code: 'custom', message: 'A discount can’t be more than 100%', path: ['value'] })
  }
  if (d.starts_on && d.ends_on && d.ends_on < d.starts_on) {
    ctx.addIssue({ code: 'custom', message: 'The end date must be on or after the start date', path: ['ends_on'] })
  }
}

export const createRateOverrideSchema = z
  .object({
    ...fields,
    category_id: fields.category_id.optional().default(null),
    is_active: fields.is_active.optional().default(true),
    notes: fields.notes.optional().default(null),
  })
  .superRefine(checkRules)

export const updateRateOverrideSchema = z.object(fields).partial().strict().superRefine(checkRules)

/** The first error, for the settings form. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Check the rate details'
}
