import { afterEach, describe, expect, it, vi } from 'vitest'

const dns = vi.hoisted(() => ({ resolve4: vi.fn(), resolveCname: vi.fn() }))
vi.mock('node:dns/promises', () => dns)

import { dnsRecordFor, isNonPublicIPv4 } from '@/lib/domains/records'
import { checkDomain } from '@/lib/domains/status'

describe('dnsRecordFor', () => {
  it('gives a root domain an A record', () => {
    expect(dnsRecordFor('amplodge.org')).toEqual({ type: 'A', name: '@', value: '76.76.21.21' })
    expect(dnsRecordFor('adepa.com.gh')).toEqual({ type: 'A', name: '@', value: '76.76.21.21' })
  })
  it('gives a subdomain a CNAME with just its left part', () => {
    expect(dnsRecordFor('app.amplodge.org')).toEqual({ type: 'CNAME', name: 'app', value: 'cname.vercel-dns.com' })
    expect(dnsRecordFor('book.adepa.com.gh')).toMatchObject({ type: 'CNAME', name: 'book' })
    expect(dnsRecordFor('a.b.example.com')).toMatchObject({ type: 'CNAME', name: 'a.b' })
  })
})

describe('isNonPublicIPv4', () => {
  it.each(['127.0.0.1', '10.1.2.3', '192.168.0.9', '172.20.0.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', 'nope'])('%s is not public', (ip) => {
    expect(isNonPublicIPv4(ip)).toBe(true)
  })
  it.each(['76.76.21.21', '172.32.0.1', '8.8.8.8'])('%s is public', (ip) => {
    expect(isNonPublicIPv4(ip)).toBe(false)
  })
})

describe('checkDomain', () => {
  afterEach(() => { vi.unstubAllGlobals(); dns.resolve4.mockReset(); dns.resolveCname.mockReset() })

  const resolves = (ips: string[]) => {
    dns.resolve4.mockResolvedValue(ips)
    dns.resolveCname.mockRejectedValue(new Error('ENODATA'))
  }

  it('no DNS record → no_dns, without fetching', async () => {
    dns.resolve4.mockRejectedValue(new Error('ENOTFOUND'))
    dns.resolveCname.mockRejectedValue(new Error('ENOTFOUND'))
    const fetchSpy = vi.fn(); vi.stubGlobal('fetch', fetchSpy)
    expect(await checkDomain('app.amplodge.org', 'amp-hostel')).toEqual({ domain: 'app.amplodge.org', state: 'no_dns' })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('answers with this property → connected', async () => {
    resolves(['76.76.21.21'])
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ slug: 'amp-lodge' }), { status: 200 })))
    expect((await checkDomain('Admin.AmpLodge.org ', 'amp-lodge')).state).toBe('connected')
  })

  it('another property or another site → elsewhere', async () => {
    resolves(['76.76.21.21'])
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ slug: 'someone-else' }), { status: 200 })))
    expect((await checkDomain('x.example.com', 'amp-lodge')).state).toBe('elsewhere')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>', { status: 404, headers: { server: 'nginx' } })))
    expect((await checkDomain('x.example.com', 'amp-lodge')).state).toBe('elsewhere')
  })

  it('reaches the platform but not attached, or HTTPS fails → not_ready', async () => {
    resolves(['76.76.21.21'])
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('not found', { status: 404, headers: { server: 'Vercel' } })))
    expect((await checkDomain('admin.amplodge.org', 'amp-lodge')).state).toBe('not_ready')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')))
    expect((await checkDomain('admin.amplodge.org', 'amp-lodge')).state).toBe('not_ready')
  })

  it('never fetches a domain that points at a private address', async () => {
    resolves(['169.254.169.254'])
    const fetchSpy = vi.fn(); vi.stubGlobal('fetch', fetchSpy)
    expect((await checkDomain('evil.example.com', 'amp-lodge')).state).toBe('elsewhere')
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
