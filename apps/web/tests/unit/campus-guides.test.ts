import { describe, expect, it } from 'vitest'
import { CAMPUS_GUIDES, formatCedis, guideBySlug, nearCampus } from '@/lib/campus-guides'
import { DESCRIPTION_MAX } from '@/lib/landing-facts'

describe('campus guides', () => {
  it('have unique, URL-safe slugs', () => {
    const slugs = CAMPUS_GUIDES.map((g) => g.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9-]+$/)
  })

  it('fit search results: title with the brand ≤ 60, description ≤ 155', () => {
    for (const g of CAMPUS_GUIDES) {
      expect(`${g.title} — Beddilo`.length, g.slug).toBeLessThanOrEqual(60)
      expect(g.description.length, g.slug).toBeLessThanOrEqual(DESCRIPTION_MAX)
      expect(g.description.length, g.slug).toBeGreaterThan(100)
    }
  })

  it('cite every price, and list every cited source on the page', () => {
    for (const g of CAMPUS_GUIDES) {
      const listed = new Set(g.sources.map((s) => s.id))
      const rows = [...('rows' in g.official ? g.official.rows : []), ...g.private.rows]
      for (const row of rows) {
        expect(listed.has(row.source), `${g.slug}: ${row.name}`).toBe(true)
        expect(row.prices.length, row.name).toBeGreaterThan(0)
        for (const p of row.prices) {
          const values = Array.isArray(p.ghs) ? p.ghs : [p.ghs]
          for (const v of values) expect(v, `${row.name} ${p.room}`).toBeGreaterThan(500)
        }
      }
      for (const s of g.sources) {
        expect(s.url, s.id).toMatch(/^https:\/\//)
        expect(s.date, s.id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      }
    }
  })

  it('link only to guides that exist', () => {
    for (const g of CAMPUS_GUIDES) for (const r of g.related) expect(guideBySlug(r), `${g.slug} → ${r}`).toBeDefined()
  })

  it('formats cedis and ranges', () => {
    expect(formatCedis(4600)).toBe('GH₵4,600')
    expect(formatCedis([7800, 20000])).toBe('GH₵7,800–20,000')
  })

  it('matches Beddilo listings by town, ignoring case', () => {
    const legon = guideBySlug('hostels-near-legon')!
    expect(nearCampus(legon, 'Madina')).toBe(true)
    expect(nearCampus(legon, ' madina ')).toBe(true)
    expect(nearCampus(legon, 'Kumasi')).toBe(false)
    expect(nearCampus(legon, null)).toBe(false)
  })
})
