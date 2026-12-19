// Server code only: it opens links over the network.
import { isShortMapsLink, parseMapLocation, type LatLng } from '@/lib/map-location'

/**
 * Hosts a shortened Maps link may pass through. Anything else stops the
 * walk, so this can't be pointed at other sites (or at internal addresses).
 */
function allowedHost(hostname: string): boolean {
  return (
    hostname === 'maps.app.goo.gl' ||
    hostname === 'goo.gl' ||
    hostname === 'g.co' ||
    hostname === 'consent.google.com' ||
    /^(www\.|maps\.)?google\.com(\.[a-z]{2})?$/.test(hostname) ||
    /^(www\.|maps\.)?google\.[a-z]{2}$/.test(hostname)
  )
}

/**
 * Opens a maps.app.goo.gl link the way a browser would and reads the
 * coordinates from where it leads. Null when it leads nowhere usable (a
 * place link with only a place id, a dead link, a slow answer).
 */
export async function resolveShortMapsLink(input: string): Promise<LatLng | null> {
  if (!isShortMapsLink(input)) return null
  let current = input.trim()
  for (let hop = 0; hop < 5; hop++) {
    let url: URL
    try {
      url = new URL(current)
    } catch {
      return null
    }
    if (url.protocol !== 'https:' || !allowedHost(url.hostname)) return null
    const found = hop > 0 ? parseMapLocation(current) : null
    if (found) return found

    let res: Response
    try {
      res = await fetch(url, {
        redirect: 'manual',
        signal: AbortSignal.timeout(5000),
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; BeddiloBot/1.0)' },
      })
    } catch {
      return null
    }
    const location = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && location) {
      current = new URL(location, url).href
      continue
    }
    if (!res.ok) return null
    // Some answers are a page, not a redirect: Google puts the full address
    // in its canonical link or og:image (…center=5.60%2C-0.18…).
    const html = (await res.text()).slice(0, 200_000)
    const canonical = /<link[^>]+rel="canonical"[^>]+href="([^"]+)"/i.exec(html)?.[1]
    const fromCanonical = canonical ? parseMapLocation(canonical.replace(/&amp;/g, '&')) : null
    if (fromCanonical) return fromCanonical
    const center = /center=(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)/i.exec(html)
    return center ? parseMapLocation(`${center[1]}, ${center[2]}`) : null
  }
  return null
}
