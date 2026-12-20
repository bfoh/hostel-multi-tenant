import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

const generateLink = vi.fn()
const sendEmail = vi.fn()
const mayEmail = vi.fn()

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ auth: { admin: { generateLink } } }),
}))
vi.mock('@/lib/email', () => ({ sendEmail: (...a: unknown[]) => sendEmail(...a), confirmAccountHtml: () => '<p>confirm</p>' }))
vi.mock('@/lib/rate-limit', () => ({
  authLimiter: {},
  enforceRateLimit: async () => null,
  mayEmail: (e: string) => mayEmail(e),
}))

import { POST as signup } from '@/app/api/auth/signup/route'
import { POST as resend } from '@/app/api/auth/resend-confirmation/route'

const req = (url: string, body: unknown) =>
  new NextRequest(url, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', host: 'beddilo.com' } })

const good = { email: 'owner@example.com', password: 'secret123', hostelName: 'Akos Lodge' }

beforeEach(() => {
  generateLink.mockReset().mockResolvedValue({ data: { properties: { hashed_token: 'h', verification_type: 'signup' }, user: { user_metadata: {} } }, error: null })
  sendEmail.mockReset().mockResolvedValue({ ok: true })
  mayEmail.mockReset().mockResolvedValue(true)
})

describe('signup confirmation email', () => {
  it('sends the email and reports success', async () => {
    const res = await signup(req('https://beddilo.com/api/auth/signup', good))
    expect(res.status).toBe(200)
    expect(sendEmail).toHaveBeenCalledOnce()
    expect(sendEmail.mock.calls[0][0].to).toBe('owner@example.com')
  })

  it('says so when the email could not be sent', async () => {
    sendEmail.mockResolvedValue({ ok: false, error: 'Brevo 401' })
    const res = await signup(req('https://beddilo.com/api/auth/signup', good))
    expect(res.status).toBe(502)
    expect((await res.json()).error).toMatch(/could not send the confirmation email/)
  })

  it('ignores bots that fill the hidden field', async () => {
    const res = await signup(req('https://beddilo.com/api/auth/signup', { ...good, website: 'http://spam.example' }))
    expect(res.status).toBe(200)
    expect(generateLink).not.toHaveBeenCalled()
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('stops flooding one address with emails', async () => {
    mayEmail.mockResolvedValue(false)
    const res = await signup(req('https://beddilo.com/api/auth/signup', good))
    expect(res.status).toBe(429)
    expect(generateLink).not.toHaveBeenCalled()
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('resend stays silent but sends nothing once the address hit its limit', async () => {
    mayEmail.mockResolvedValue(false)
    const res = await resend(req('https://beddilo.com/api/auth/resend-confirmation', { email: 'owner@example.com' }))
    expect(res.status).toBe(200)
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('resend sends a fresh link when allowed', async () => {
    const res = await resend(req('https://beddilo.com/api/auth/resend-confirmation', { email: 'Owner@Example.com ' }))
    expect(res.status).toBe(200)
    expect(sendEmail).toHaveBeenCalledOnce()
    expect(sendEmail.mock.calls[0][0].to).toBe('owner@example.com')
  })
})
