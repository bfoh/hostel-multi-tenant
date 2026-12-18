/**
 * Contrast-safe brand tokens from a property's own colour.
 *
 * A property's `primary_color` themes the owner app (`--color-brand*`, HSL
 * channels) and its guest pages (`--prop*`, RGB channels). Pale or very
 * saturated colours would otherwise give unreadable buttons and links, so:
 *   · fill   = the colour itself (or darkened if neither white nor ink text
 *              can reach 4.5:1 on it)
 *   · fg     = white or ink, whichever reaches 4.5:1 on the fill
 *   · text   = a darker shade of the colour that reaches 4.5:1 on white
 *              (links, focus ring, selected text)
 *   · onDark = a lighter shade that reaches 4.5:1 on the black sidebar
 *   · subtle = a 95 % lightness tint for selected rows and soft fills
 * Pure functions, safe on the server and the client.
 */

type RGB = [number, number, number]
type HSL = [number, number, number] // h 0–360, s 0–100, l 0–100

const WHITE: RGB = [255, 255, 255]
const INK: RGB = [28, 27, 24] // #1C1B18 owner-app text
const SIDEBAR: RGB = [10, 10, 9] // #0A0A09

export const DEFAULT_OWNER_BRAND = '#173B42' // Deep Teal
export const DEFAULT_GUEST_BRAND = '#6240E3' // Beddilo violet (decision 16)

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n))
}

export function parseColor(input: string | null | undefined): RGB | null {
  if (!input) return null
  const s = input.trim()
  const hex = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hex) {
    let h = hex[1]
    if (h.length === 3) h = h.split('').map((c) => c + c).join('')
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
  }
  // "H S% L%" channels (legacy header format)
  const hsl = s.match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/)
  if (hsl) return hslToRgb([Number(hsl[1]), Number(hsl[2]), Number(hsl[3])])
  return null
}

export function rgbToHsl([r, g, b]: RGB): HSL {
  const rn = r / 255, gn = g / 255, bn = b / 255
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  let h = 0, s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6
    else if (max === gn) h = ((bn - rn) / d + 2) / 6
    else h = ((rn - gn) / d + 4) / 6
  }
  return [h * 360, s * 100, l * 100]
}

export function hslToRgb([h, s, l]: HSL): RGB {
  const sn = s / 100, ln = l / 100
  const k = (n: number) => (n + h / 30) % 12
  const a = sn * Math.min(ln, 1 - ln)
  const f = (n: number) => ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)]
}

function luminance([r, g, b]: RGB) {
  const c = [r, g, b].map((v) => {
    const x = v / 255
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

export function contrast(a: RGB, b: RGB) {
  const la = luminance(a), lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** Move lightness in `step` until `test` passes (or the end of the range). */
function shiftUntil(hsl: HSL, step: number, test: (c: RGB) => boolean): HSL {
  let [h, s, l] = hsl
  for (let i = 0; i < 100 && !test(hslToRgb([h, s, l])); i++) {
    l = clamp(l + step, 0, 100)
    if (l === 0 || l === 100) break
  }
  return [h, s, l]
}

const fmtHsl = ([h, s, l]: HSL) => `${Math.round(h)} ${Math.round(s * 10) / 10}% ${Math.round(l * 10) / 10}%`
const fmtRgb = ([r, g, b]: RGB) => `${r} ${g} ${b}`

export interface BrandShades {
  fill: HSL
  hover: HSL
  active: HSL
  subtle: HSL
  subtleHover: HSL
  fg: RGB
  text: HSL
  onDark: HSL
}

export function brandShades(color: string | null | undefined, fallback = DEFAULT_OWNER_BRAND): BrandShades {
  const rgb = parseColor(color) ?? parseColor(fallback)!
  let fill = rgbToHsl(rgb)

  const passes = (c: RGB) => contrast(WHITE, c) >= 4.5 || contrast(INK, c) >= 4.5
  if (!passes(hslToRgb(fill))) fill = shiftUntil(fill, -2, passes)
  const fillRgb = hslToRgb(fill)
  const fg: RGB = contrast(WHITE, fillRgb) >= contrast(INK, fillRgb) ? WHITE : INK
  const darkFg = fg === WHITE

  // Hover/active move away from the fg colour so the label keeps its contrast.
  const dir = darkFg ? -1 : -1
  const hover: HSL = [fill[0], fill[1], clamp(fill[2] + dir * (darkFg ? 5 : 6), 0, 100)]
  const active: HSL = [fill[0], fill[1], clamp(fill[2] + dir * (darkFg ? 9 : 11), 0, 100)]
  const hoverSafe = darkFg ? hover : shiftUntil(hover, 1, (c) => contrast(INK, c) >= 4.5)
  const activeSafe = darkFg ? active : shiftUntil(active, 1, (c) => contrast(INK, c) >= 4.5)

  const satTint = Math.min(fill[1], 45)
  const subtle: HSL = [fill[0], satTint, 95]
  const subtleHover: HSL = [fill[0], satTint, 90]
  // The text shade is used on white and on the soft tint (selected rows,
  // "soft" notes), so it must reach 4.5:1 on both.
  const subtleRgb = hslToRgb(subtle)
  const text = shiftUntil(rgbToHsl(rgb), -2, (c) => contrast(c, WHITE) >= 4.5 && contrast(c, subtleRgb) >= 4.5)
  const onDark = shiftUntil(rgbToHsl(rgb), 2, (c) => contrast(c, SIDEBAR) >= 4.5)

  return { fill, hover: hoverSafe, active: activeSafe, subtle, subtleHover, fg, text, onDark }
}

/** CSS declarations for the owner app / shared primitives (`--color-brand*`, HSL channels). */
export function brandCssVars(color: string | null | undefined, fallback = DEFAULT_OWNER_BRAND): string {
  const t = brandShades(color, fallback)
  return [
    `--color-brand: ${fmtHsl(t.fill)};`,
    `--color-brand-hover: ${fmtHsl(t.hover)};`,
    `--color-brand-active: ${fmtHsl(t.active)};`,
    `--color-brand-subtle: ${fmtHsl(t.subtle)};`,
    `--color-brand-subtle-hover: ${fmtHsl(t.subtleHover)};`,
    `--color-brand-fg: ${fmtHsl(rgbToHsl(t.fg))};`,
    `--color-brand-text: ${fmtHsl(t.text)};`,
    `--color-brand-on-dark: ${fmtHsl(t.onDark)};`,
  ].join(' ')
}

/** Inline style object for property guest pages: `--prop*` (RGB) plus `--color-brand*`. */
export function propertyThemeStyle(color: string | null | undefined): Record<string, string> {
  const t = brandShades(color, DEFAULT_GUEST_BRAND)
  const style: Record<string, string> = {
    '--prop': fmtRgb(hslToRgb(t.fill)),
    '--prop-hover': fmtRgb(hslToRgb(t.hover)),
    '--prop-soft': fmtRgb(hslToRgb(t.subtle)),
    '--prop-ink': fmtRgb(t.fg),
    '--prop-text': fmtRgb(hslToRgb(t.text)),
  }
  for (const decl of brandCssVars(color, DEFAULT_GUEST_BRAND).split(';')) {
    const [k, v] = decl.split(':').map((x) => x?.trim())
    if (k && v) style[k] = v
  }
  return style
}
