/**
 * A property's map pin, as owners give it: a Google Maps link, or the
 * coordinates Google Maps shows when you press on a spot ("5.6037, -0.1870"
 * or 5°36'13.3"N 0°11'13.2"W). Shared by the settings form (live preview)
 * and the settings API (the check that counts). No network here: short
 * maps.app.goo.gl links are opened by the API, see resolveShortMapsLink.
 */

export type LatLng = { lat: number; lng: number }

const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)'
const PAIR = new RegExp(`^\\s*${NUM}\\s*[,\\s]\\s*${NUM}\\s*$`)

function valid(lat: number, lng: number): LatLng | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  return { lat: round6(lat), lng: round6(lng) }
}

function round6(n: number): number {
  return Math.round(n * 1e6) / 1e6
}

function pair(text: string | null | undefined): LatLng | null {
  if (!text) return null
  const m = PAIR.exec(text)
  return m ? valid(Number(m[1]), Number(m[2])) : null
}

/** 5°36'13.3"N 0°11'13.2"W, with ’ ″ or plain quotes, optional spaces. */
function dms(text: string): LatLng | null {
  const part = `(\\d{1,3})\\s*°\\s*(?:(\\d{1,2})\\s*['’′]\\s*)?(?:(\\d{1,2}(?:\\.\\d+)?)\\s*(?:"|”|″|'')\\s*)?([NSEW])`
  const m = new RegExp(`${part}[\\s,]+${part}`, 'i').exec(text)
  if (!m) return null
  const toDec = (d: string, mi?: string, s?: string) => Number(d) + Number(mi ?? 0) / 60 + Number(s ?? 0) / 3600
  const a = { v: toDec(m[1], m[2], m[3]), h: m[4].toUpperCase() }
  const b = { v: toDec(m[5], m[6], m[7]), h: m[8].toUpperCase() }
  const latPart = 'NS'.includes(a.h) ? a : 'NS'.includes(b.h) ? b : null
  const lngPart = 'EW'.includes(a.h) ? a : 'EW'.includes(b.h) ? b : null
  if (!latPart || !lngPart || latPart === lngPart) return null
  return valid(latPart.h === 'S' ? -latPart.v : latPart.v, lngPart.h === 'W' ? -lngPart.v : lngPart.v)
}

function fromUrl(raw: string): LatLng | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  const full = decodeURIComponent(url.href)
  // The dropped pin of a place link (data=…!3d5.60!4d-0.18) is the place
  // itself; the @lat,lng that also appears is only where the map was centred.
  const pin = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(full)
  if (pin) return valid(Number(pin[1]), Number(pin[2]))
  for (const key of ['q', 'query', 'll', 'destination', 'daddr', 'center', 'sll']) {
    const hit = pair(url.searchParams.get(key)?.replace(/^loc:/, ''))
    if (hit) return hit
  }
  const at = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(full)
  if (at) return valid(Number(at[1]), Number(at[2]))
  const inPath = /\/(?:place|search|dir)\/(?:[^/]*\/)?(-?\d+(?:\.\d+)?),\s*\+?(-?\d+(?:\.\d+)?)/.exec(full)
  if (inPath) return valid(Number(inPath[1]), Number(inPath[2]))
  // Google's cookie page wraps the real address in ?continue=.
  const next = url.searchParams.get('continue')
  return next && next !== raw ? fromUrl(next) : null
}

/** Coordinates from whatever the owner pasted, or null if there are none in it. */
export function parseMapLocation(input: string | null | undefined): LatLng | null {
  const text = (input ?? '').trim()
  if (!text) return null
  if (/^https?:\/\//i.test(text)) return fromUrl(text)
  return pair(text) ?? dms(text)
}

const SHORT_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl', 'g.co'])

/** A shortened Google Maps link, which only says where it goes when opened. */
export function isShortMapsLink(input: string | null | undefined): boolean {
  try {
    const url = new URL((input ?? '').trim())
    if (!SHORT_HOSTS.has(url.hostname)) return false
    return url.hostname === 'maps.app.goo.gl' || url.pathname.startsWith('/maps') || url.pathname.startsWith('/kgs')
  } catch {
    return false
  }
}

/** Ghana's mainland and coast, with a margin. Rejects swapped or foreign pins. */
export function inGhana({ lat, lng }: LatLng): boolean {
  return lat >= 4.4 && lat <= 11.4 && lng >= -3.5 && lng <= 1.5
}

export function formatLatLng({ lat, lng }: LatLng): string {
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`
}

/** Opens Google Maps on the pin (and offers directions on phones). */
export function mapsPinUrl({ lat, lng }: LatLng): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
}

export function mapsDirectionsUrl({ lat, lng }: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
}

/** Both columns or neither, as stored. */
export function storedPin(lat: number | null | undefined, lng: number | null | undefined): LatLng | null {
  return typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null
}
