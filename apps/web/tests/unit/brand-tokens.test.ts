import { describe, expect, it } from 'vitest'
import { brandShades, contrast, hslToRgb, parseColor, propertyThemeStyle } from '@/lib/color/brand-tokens'

const WHITE = [255, 255, 255] as [number, number, number]

describe('brandShades contrast guard', () => {
  for (const c of ['#173B42', '#FFD400', '#A7F3D0', '#2563EB', '#FF0000', '#F5F5F5', '#000000', '#6240E3']) {
    it(`gives AA button and link shades for ${c}`, () => {
      const t = brandShades(c)
      expect(contrast(t.fg, hslToRgb(t.fill))).toBeGreaterThanOrEqual(4.5)
      expect(contrast(hslToRgb(t.text), WHITE)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.fg, hslToRgb(t.hover))).toBeGreaterThanOrEqual(4.5)
    })
  }
  it('falls back to violet on guest pages and teal in the owner app', () => {
    expect(propertyThemeStyle(null)['--prop']).toBe('98 64 227')
    expect(brandShades(null).fill.map(Math.round)).toEqual([190, 48, 17])
  })
  it('parses legacy HSL channels', () => {
    expect(parseColor('190 48% 17%')).not.toBeNull()
  })
})
