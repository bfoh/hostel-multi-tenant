'use client'

import { useState, useEffect, useCallback } from 'react'
import { Check } from 'lucide-react'

// ── Color math ────────────────────────────────────────────────────────────────

function hslToHex(h: number, s: number, l: number): string {
  const lf = l / 100
  const a  = (s / 100) * Math.min(lf, 1 - lf)
  const f  = (n: number) => {
    const k     = (n + h / 30) % 12
    const color = lf - a * Math.max(Math.min(k - 3, 9 - k, 1), -1)
    return Math.round(255 * color).toString(16).padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

function hexToHsl(hex: string): [number, number, number] | null {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return null
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  let h = 0, s = 0
  const l = (max + min) / 2
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break
      case g: h = ((b - r) / d + 2) / 6; break
      case b: h = ((r - g) / d + 4) / 6; break
    }
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)]
}

// 9 monochromatic shades at fixed lightness steps for the current hue+saturation
function generateShades(h: number, s: number): string[] {
  return [15, 25, 35, 45, 55, 65, 73, 82, 91].map(l => hslToHex(h, Math.max(s, 20), l))
}

// ── Preset palette ────────────────────────────────────────────────────────────

// Twelve clearly different hues, all dark enough for white text on buttons.
const PRESETS: { hex: string; name: string }[] = [
  { hex: '#173B42', name: 'Deep teal' },
  { hex: '#0E6B5E', name: 'Teal' },
  { hex: '#1E6B3A', name: 'Forest green' },
  { hex: '#1F618D', name: 'Ocean blue' },
  { hex: '#1B2A4E', name: 'Navy' },
  { hex: '#3D3A9E', name: 'Indigo' },
  { hex: '#6C3483', name: 'Plum' },
  { hex: '#9B2257', name: 'Berry' },
  { hex: '#B8251A', name: 'Brick red' },
  { hex: '#A4471B', name: 'Rust' },
  { hex: '#8A5A00', name: 'Amber' },
  { hex: '#2C3E50', name: 'Charcoal' },
]

// ── Slider component ──────────────────────────────────────────────────────────

interface SliderProps {
  label:      string
  value:      number
  min:        number
  max:        number
  background: string
  thumbColor: string
  pct:        number      // 0-100 position for thumb
  onChange:   (v: number) => void
}

function ColorSlider({ label, value, min, max, background, thumbColor, pct, onChange }: SliderProps) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <p className="text-xs font-medium text-text-secondary" aria-hidden="true">{label}</p>
        <p className="num text-xs text-text-tertiary" aria-hidden="true">{value}</p>
      </div>
      <div className="relative h-5 rounded-full ring-1 ring-inset ring-black/5 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-text" style={{ background }}>
        <input
          type="range"
          aria-label={label}
          min={min} max={max} value={value}
          onChange={e => onChange(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        {/* Custom thumb */}
        <div
          className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border-2 border-white shadow-md"
          style={{
            left:            `calc(${pct}% - 10px)`,
            backgroundColor: thumbColor,
          }}
        />
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

interface ColorPickerFieldProps {
  value:    string
  onChange: (hex: string) => void
}

export function ColorPickerField({ value, onChange }: ColorPickerFieldProps) {
  const parsed = hexToHsl(value) ?? [213, 62, 28]

  const [hue, setHue] = useState(parsed[0])
  const [sat, setSat] = useState(parsed[1])
  const [lit, setLit] = useState(parsed[2])
  const [hex, setHex] = useState(value || hslToHex(parsed[0], parsed[1], parsed[2]))

  // When parent changes value externally (e.g. preset click), re-sync HSL
  useEffect(() => {
    if (!value || value === hex) return
    const hsl = hexToHsl(value)
    if (!hsl) return
    setHue(hsl[0]); setSat(hsl[1]); setLit(hsl[2])
    setHex(value)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const apply = useCallback((h: number, s: number, l: number) => {
    const computed = hslToHex(h, s, l)
    setHex(computed)
    onChange(computed)
  }, [onChange])

  function handleHexInput(raw: string) {
    setHex(raw)
    if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
      const hsl = hexToHsl(raw)
      if (hsl) { setHue(hsl[0]); setSat(hsl[1]); setLit(hsl[2]) }
      onChange(raw)
    }
  }

  const shades      = generateShades(hue, sat)
  const currentHex  = hslToHex(hue, sat, lit)
  const pureHue     = hslToHex(hue, 100, 50)

  const [custom, setCustom] = useState(false)

  return (
    <div className="space-y-4 rounded-lg border border-border bg-surface p-4">

      {/* ── Suggested colours (most owners stop here) ─────────────── */}
      <div>
        <p className="mb-2 text-[13px] font-medium text-text-secondary" id="cp-suggested">Pick a colour</p>
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-12" role="group" aria-labelledby="cp-suggested">
          {PRESETS.map(({ hex: c, name }) => {
            const isActive = value.toLowerCase() === c.toLowerCase()
            return (
              <button
                key={c}
                type="button"
                title={name}
                onClick={() => onChange(c)}
                aria-label={name}
                aria-pressed={isActive}
                className={`flex aspect-square min-h-11 items-center justify-center rounded-md text-white ring-1 ring-inset ring-black/10 transition-shadow ${
                  isActive ? 'outline outline-2 outline-offset-2 outline-text-primary' : 'hover:ring-black/40'
                }`}
                style={{ backgroundColor: c }}
              >
                {isActive && <Check className="size-5 drop-shadow" aria-hidden="true" />}
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Current colour + Custom toggle ───────────────────────── */}
      <div className="flex items-center gap-3 border-t border-border-muted pt-4">
        <div
          className="size-10 shrink-0 rounded-md ring-1 ring-inset ring-black/10"
          style={{ backgroundColor: value || currentHex }}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-text-secondary">
            Your colour{PRESETS.find((p) => p.hex.toLowerCase() === (value || currentHex).toLowerCase()) ? `: ${PRESETS.find((p) => p.hex.toLowerCase() === (value || currentHex).toLowerCase())!.name}` : ''}
          </p>
          <p className="font-mono text-sm text-text-primary">{(value || currentHex).toUpperCase()}</p>
        </div>
        <button
          type="button"
          onClick={() => setCustom((v) => !v)}
          aria-expanded={custom}
          aria-controls="cp-custom"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-sm font-medium text-text-primary transition-colors hover:bg-surface-raised md:min-h-9"
        >
          Custom colour
          <svg className={`size-4 transition-transform ${custom ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>

      {custom && (
        <div id="cp-custom" className="space-y-5 border-t border-border-muted pt-4">
          {/* ── Exact code ─────────────────────────────────────────── */}
          <div>
            <label htmlFor="cp-hex" className="mb-1.5 block text-[13px] font-medium text-text-secondary">Colour code</label>
            <input
              id="cp-hex"
              className="h-11 w-full rounded-md border border-border-input bg-surface px-3 font-mono text-base text-text-primary placeholder:text-text-placeholder transition-[border-color,box-shadow] focus:border-brand-text focus:outline-none focus:ring-[3px] focus:ring-brand-text/20 md:h-9 md:text-sm"
              value={hex}
              onChange={e => handleHexInput(e.target.value)}
              placeholder="e.g. #1B4F72"
              maxLength={7}
              spellCheck={false}
            />
          </div>

          {/* ── Sliders ─────────────────────────────────────────────── */}
          <div className="space-y-3">
            <ColorSlider
              label="Hue"
              value={hue} min={0} max={360}
              background="linear-gradient(to right,#ff0000,#ffff00,#00ff00,#00ffff,#0000ff,#ff00ff,#ff0000)"
              thumbColor={pureHue}
              pct={hue / 360 * 100}
              onChange={h => { setHue(h); apply(h, sat, lit) }}
            />
            <ColorSlider
              label="Saturation"
              value={sat} min={0} max={100}
              background={`linear-gradient(to right,${hslToHex(hue,0,lit)},${hslToHex(hue,100,lit)})`}
              thumbColor={currentHex}
              pct={sat}
              onChange={s => { setSat(s); apply(hue, s, lit) }}
            />
            <ColorSlider
              label="Lightness"
              value={lit} min={5} max={92}
              background={`linear-gradient(to right,#111,${pureHue},#fff)`}
              thumbColor={currentHex}
              pct={(lit - 5) / 87 * 100}
              onChange={l => { setLit(l); apply(hue, sat, l) }}
            />
          </div>

          {/* ── Monochromatic shades ─────────────────────────────────── */}
          <div>
            <p className="mb-2 text-[13px] font-medium text-text-secondary" id="cp-shades">Shades of this colour</p>
            <div className="grid grid-cols-9 gap-1.5" role="group" aria-labelledby="cp-shades">
              {shades.map((shade, i) => {
                const isActive = value.toLowerCase() === shade.toLowerCase()
                return (
                  <button
                    key={i}
                    type="button"
                    title={shade}
                    onClick={() => {
                      const hsl = hexToHsl(shade)
                      if (hsl) { setHue(hsl[0]); setSat(hsl[1]); setLit(hsl[2]) }
                      setHex(shade)
                      onChange(shade)
                    }}
                    aria-label={`Use ${shade}`}
                    aria-pressed={isActive}
                    className={`aspect-square min-h-8 rounded-md ring-1 ring-inset ring-black/10 transition-shadow ${
                      isActive ? 'outline outline-2 outline-offset-2 outline-text-primary' : 'hover:ring-black/30'
                    }`}
                    style={{ backgroundColor: shade }}
                  />
                )
              })}
            </div>
            <div className="mt-1.5 flex justify-between px-0.5" aria-hidden="true">
              <span className="text-xs text-text-tertiary">Darker</span>
              <span className="text-xs text-text-tertiary">Lighter</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
