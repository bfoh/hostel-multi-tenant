import { describe, it, expect, beforeAll, vi } from 'vitest'
import { NextRequest } from 'next/server'

const getUser = vi.fn()
let tenantHeader: string | null = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
vi.mock('next/headers', () => ({ headers: async () => new Headers(tenantHeader ? { 'x-tenant-id': tenantHeader } : {}) }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser } }) }))

import { GET, POST } from '@/app/api/documents/file/route'

beforeAll(() => { process.env.DOCUMENT_LINK_SECRET = 'test-secret' })

const post = (body: unknown) =>
  POST(new NextRequest('https://app.test/api/documents/file', { method: 'POST', body: JSON.stringify(body) }))

describe('files for the phone apps', () => {
  it('turns a CSV into a link and back, byte for byte', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
    const csv = 'Room,Amount\n101,GH₵10.00\n"a, b",x'
    const res = await post({ filename: 'trial balance.csv', content: csv })
    expect(res.status).toBe(200)
    const { path } = await res.json()
    expect(path).toMatch(/^\/api\/documents\/file\?t=/)

    const file = await GET(new NextRequest(`https://gh-hostels.vercel.app${path}`))
    expect(file.status).toBe(200)
    expect(file.headers.get('content-disposition')).toBe('attachment; filename="trial balance.csv"')
    const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await file.arrayBuffer())
    expect(text).toBe(`\uFEFF${csv}`)
  })

  it('carries a PNG unchanged', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
    const bytes = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 255])
    const res = await post({ filename: 'qr.png', type: 'image/png', encoding: 'base64', content: Buffer.from(bytes).toString('base64') })
    const { path } = await res.json()
    const file = await GET(new NextRequest(`https://x.test${path}`))
    expect(file.headers.get('content-type')).toBe('image/png')
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(bytes)
  })

  it('needs a signed-in person to make a link', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    expect((await post({ filename: 'x.csv', content: 'a' })).status).toBe(401)
  })

  it('refuses a missing or changed link', async () => {
    expect((await GET(new NextRequest('https://x.test/api/documents/file'))).status).toBe(401)
    expect((await GET(new NextRequest('https://x.test/api/documents/file?t=abc.def'))).status).toBe(401)
  })
})
