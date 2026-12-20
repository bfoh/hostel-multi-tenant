import { describe, it, expect, beforeAll, vi, afterEach } from 'vitest'
import { signedDocumentPath, verifyDocumentToken, isDocumentPath } from '@/lib/documents/link'

const BOOKING = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'
const TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const path = `/api/bookings/${BOOKING}/invoice`
const tokenOf = (href: string) => new URL(href, 'https://x.test').searchParams.get('t')!

beforeAll(() => { process.env.DOCUMENT_LINK_SECRET = 'test-secret' })
afterEach(() => vi.useRealTimers())

describe('signed document links', () => {
  it('opens the one document it was made for', async () => {
    const href = await signedDocumentPath(path, TENANT)
    expect(href.startsWith(`${path}?t=`)).toBe(true)
    const link = await verifyDocumentToken(tokenOf(href), path)
    expect(link).toMatchObject({ path, tenantId: TENANT })
  })

  it('refuses another document with the same token', async () => {
    const href = await signedDocumentPath(path, TENANT)
    expect(await verifyDocumentToken(tokenOf(href), `/api/bookings/${OTHER}/invoice`)).toBeNull()
    expect(await verifyDocumentToken(tokenOf(href), `/api/bookings/${BOOKING}/lease`)).toBeNull()
  })

  it('refuses a token that was changed', async () => {
    const token = tokenOf(await signedDocumentPath(path, TENANT))
    const [body, sig] = token.split('.')
    const forged = Buffer.from(JSON.stringify({ path, tenantId: OTHER, exp: 9999999999 })).toString('base64url')
    expect(await verifyDocumentToken(`${forged}.${sig}`, path)).toBeNull()
    expect(await verifyDocumentToken(`${body}.${sig.slice(0, -2)}xx`, path)).toBeNull()
    expect(await verifyDocumentToken('nonsense', path)).toBeNull()
  })

  it('stops working when it expires', async () => {
    const token = tokenOf(await signedDocumentPath(path, TENANT, { ttlSeconds: 60 }))
    vi.useFakeTimers()
    vi.setSystemTime(Date.now() + 61_000)
    expect(await verifyDocumentToken(token, path)).toBeNull()
  })

  it('carries the resident for a resident invoice', async () => {
    const p = `/api/occupant/invoices/${BOOKING}/pdf`
    const link = await verifyDocumentToken(tokenOf(await signedDocumentPath(p, TENANT, { occupantId: OTHER })), p)
    expect(link?.occupantId).toBe(OTHER)
  })

  it('is only made for document addresses', async () => {
    expect(isDocumentPath('/api/bookings')).toBe(false)
    expect(isDocumentPath(`/api/payroll/${BOOKING}/payslip`)).toBe(true)
    await expect(signedDocumentPath('/api/settings', TENANT)).rejects.toThrow()
  })
})
