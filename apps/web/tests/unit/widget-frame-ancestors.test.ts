/**
 * Which websites may show a property's booking page in the booking widget:
 * the owner's allowed domains (and their subdomains), or any site when the
 * list is empty, as Settings → Booking Widget says.
 */
import { describe, expect, it } from 'vitest'
import { cleanDomain, frameAncestors } from '@/lib/widget/frame-ancestors'

describe('cleanDomain', () => {
  it('reduces what owners type to a hostname', () => {
    expect(cleanDomain('https://www.Abrempong.com/rooms?x=1')).toBe('www.abrempong.com')
    expect(cleanDomain(' abrempong.com:8080 ')).toBe('abrempong.com')
    expect(cleanDomain('*.abrempong.com')).toBe('abrempong.com')
  })
  it('rejects things that are not hostnames', () => {
    expect(cleanDomain('localhost')).toBeNull()
    expect(cleanDomain("abrempong.com 'unsafe-inline'")).toBeNull()
    expect(cleanDomain('')).toBeNull()
  })
})

describe('frameAncestors', () => {
  it('allows any website when no domains are set', () => {
    expect(frameAncestors([])).toBe("frame-ancestors 'self' https: http:")
    expect(frameAncestors(null)).toBe("frame-ancestors 'self' https: http:")
  })
  it('allows only the listed sites and their subdomains', () => {
    const csp = frameAncestors(['abrempong.com', 'https://abrempong.com/', 'bad value;'])
    expect(csp).toBe(
      "frame-ancestors 'self' https://abrempong.com https://*.abrempong.com http://abrempong.com http://*.abrempong.com",
    )
  })
  it('never lets a value break out of the directive', () => {
    expect(frameAncestors(['evil.com; script-src *'])).toBe("frame-ancestors 'self'")
    expect(frameAncestors(['  ', ''])).toBe("frame-ancestors 'self' https: http:")
  })
})
