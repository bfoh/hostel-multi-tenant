/**
 * Which websites may show a property's booking page inside the booking
 * widget (public/widget.js → /book/<slug>?embed=1). The owner lists their
 * sites under Settings → Booking Widget → Allowed domains; an empty list
 * means any site, as that setting has always said. Sent as a CSP
 * frame-ancestors directive, which browsers apply instead of the
 * site-wide X-Frame-Options: DENY.
 */

/** "https://www.Example.com:8080/x" → "www.example.com"; null if it isn't a hostname. */
export function cleanDomain(raw: string): string | null {
  const host = raw.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0].split(':')[0].replace(/^\*\./, '')
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : null
}

export function frameAncestors(domains: string[] | null | undefined): string {
  const listed = (domains ?? []).filter((d) => d.trim() !== '')
  if (listed.length === 0) return "frame-ancestors 'self' https: http:"
  const hosts = [...new Set(listed.map(cleanDomain).filter((d): d is string => !!d))]
  // The owner meant to restrict it, but nothing they typed is a website.
  if (hosts.length === 0) return "frame-ancestors 'self'"
  const sources = hosts.flatMap((h) => [`https://${h}`, `https://*.${h}`, `http://${h}`, `http://*.${h}`])
  return `frame-ancestors 'self' ${sources.join(' ')}`
}

/** The owner's allowed widget domains, looked up by slug (Edge-safe REST call). */
export async function widgetDomainsForSlug(slug: string): Promise<string[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return []
  try {
    const res = await fetch(
      `${url}/rest/v1/tenants?slug=eq.${encodeURIComponent(slug)}&select=widget_domains&limit=1`,
      { headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' }, cache: 'no-store' },
    )
    if (!res.ok) return []
    const rows = (await res.json()) as Array<{ widget_domains?: string[] | null }>
    return Array.isArray(rows) && rows[0]?.widget_domains ? rows[0].widget_domains : []
  } catch {
    return []
  }
}
