import { describe, it, expect } from 'vitest'
import { z } from 'zod'
import { invalidMessage, invalidRequest } from '@/lib/api/invalid'

const schema = z.object({
  guest: z.object({ phone: z.string().max(15), email: z.string().email().optional() }),
  room_id: z.string().uuid(),
})

describe('validation errors people can read', () => {
  it('names the fields to fix in plain words', () => {
    const r = schema.safeParse({ guest: { phone: '+233 24 123 45678', email: 'nope' }, room_id: 'x' })
    expect(r.success).toBe(false)
    expect(invalidMessage(r.error!)).toBe('Please check the phone number, email address and room, then try again.')
  })

  it('falls back to a general sentence when no field is named', () => {
    const r = z.object({ a: z.string().optional() }).refine(() => false, 'x').safeParse({})
    expect(invalidMessage(r.error!)).toMatch(/^Some details are missing/)
  })

  it('always sends a string error, with the field list alongside', async () => {
    const r = schema.safeParse({})
    const res = invalidRequest(r.error!)
    expect(res.status).toBe(422)
    const body = await res.json()
    expect(typeof body.error).toBe('string')
    expect(body.fields).toHaveProperty('room_id')
  })
})
