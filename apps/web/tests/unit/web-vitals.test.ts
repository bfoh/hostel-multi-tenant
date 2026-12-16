/**
 * Real-user page speed: which page a load is credited to, what is sent
 * (nothing beyond the fixed fields), and how the dashboard reads p75s.
 */
import { describe, expect, it } from 'vitest'
import { webVitalRoute } from '@/lib/analytics/marketplace-events'
import { formatVital, landingRoute, MIN_SAMPLES, vitalsTable, webVitalEvent } from '@/lib/analytics/web-vitals'

describe('webVitalRoute', () => {
  it('names the four marketplace page types and nothing else', () => {
    expect(webVitalRoute('/')).toBe('home')
    expect(webVitalRoute('/browse')).toBe('browse')
    expect(webVitalRoute('/listing/unity-hall')).toBe('listing')
    expect(webVitalRoute('/book')).toBe('book')
    expect(webVitalRoute('/book/unity-hall')).toBe('book')
    expect(webVitalRoute('/book/a/b')).toBeNull()
    expect(webVitalRoute('/dashboard')).toBeNull()
    expect(webVitalRoute('/listing/a/b')).toBeNull()
  })
})

describe('landingRoute', () => {
  it('credits the page the document loaded', () => {
    expect(landingRoute('https://gh-hostels.com/browse?type=all', '/browse')).toBe('browse')
  })

  it("credits nothing when the visitor moved here inside the app, since the load was another page's", () => {
    expect(landingRoute('https://gh-hostels.com/', '/browse')).toBeNull()
    expect(landingRoute(undefined, '/browse')).toBeNull()
    expect(landingRoute('not a url', '/browse')).toBeNull()
  })
})

describe('webVitalEvent', () => {
  it('sends the metric, a rounded value, its rating, the page type, how it loaded and a short release', () => {
    expect(webVitalEvent({ name: 'LCP', value: 1834.6, rating: 'good', navigationType: 'navigate' }, 'home', 'e38e5fd0123456789abcdef0123456789abcdef0')).toEqual({
      event: 'web_vital',
      props: { metric: 'LCP', value: 1835, rating: 'good', route: 'home', nav: 'navigate', release: 'e38e5fd' },
    })
    expect(webVitalEvent({ name: 'CLS', value: 0.123456, rating: 'needs-improvement' }, 'browse')?.props).toEqual({
      metric: 'CLS', value: 0.1235, rating: 'needs-improvement', route: 'browse',
    })
  })

  it('skips metrics outside the three Core Web Vitals, and bad values', () => {
    expect(webVitalEvent({ name: 'TTFB', value: 300, rating: 'good' }, 'home')).toBeNull()
    expect(webVitalEvent({ name: 'FCP', value: 300, rating: 'good' }, 'home')).toBeNull()
    expect(webVitalEvent({ name: 'LCP', value: Number.NaN, rating: 'good' }, 'home')).toBeNull()
  })

  it('drops an unknown load type or a malformed release rather than sending it', () => {
    const props = webVitalEvent({ name: 'INP', value: 90, rating: 'good', navigationType: 'teleport' }, 'book', 'main')?.props
    expect(props).toEqual({ metric: 'INP', value: 90, rating: 'good', route: 'book' })
  })
})

describe('vitalsTable', () => {
  const row = (route: string, metric: string, samples: number, p75: number, good: number, device = 'mobile') =>
    ({ route, metric, device, samples: String(samples), p75, good: String(good), needs_improvement: '0', poor: '0' })

  it('judges p75 against Google’s good limits once there are enough loads', () => {
    const t = vitalsTable([row('home', 'LCP', 40, 2400, 32), row('home', 'INP', 40, 260, 20)], 'mobile')
    expect(t[0].route).toBe('home')
    expect(t[0].cells.LCP).toEqual({ samples: 40, p75: 2400, goodPct: 80, enough: true, passes: true })
    expect(t[0].cells.INP.passes).toBe(false)
  })

  it('says nothing about pass or fail with too few loads, and never mixes devices', () => {
    const t = vitalsTable([row('browse', 'LCP', MIN_SAMPLES - 1, 1000, 29), row('browse', 'LCP', 99, 9000, 0, 'desktop')], 'mobile')
    const browse = t.find((r) => r.route === 'browse')!
    expect(browse.cells.LCP).toMatchObject({ samples: MIN_SAMPLES - 1, enough: false, passes: null })
    expect(t.find((r) => r.route === 'book')!.cells.CLS).toEqual({ samples: 0, p75: null, goodPct: null, enough: false, passes: null })
  })
})

describe('formatVital', () => {
  it('formats each metric in its own unit', () => {
    expect(formatVital('LCP', 1834)).toBe('1.8 s')
    expect(formatVital('INP', 123.4)).toBe('123 ms')
    expect(formatVital('CLS', 0.04)).toBe('0.04')
    expect(formatVital('CLS', null)).toBe('—')
  })
})
