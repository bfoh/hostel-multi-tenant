/**
 * Whether a property's custom domain actually works — checked live, from
 * the outside, the way a guest's phone would reach it. Needs no Vercel
 * credentials: it looks the domain up in DNS, then asks the domain for
 * /.well-known/beddilo-domain, which this app answers with the slug of the
 * property that host belongs to (app/.well-known/beddilo-domain/route.ts).
 */

import { resolve4, resolveCname } from 'node:dns/promises'
import { isNonPublicIPv4, type DomainStatus } from './records'

export type { DomainState, DomainStatus } from './records'

async function lookup(domain: string): Promise<{ resolves: boolean; ips: string[] }> {
  const [a, cname] = await Promise.allSettled([resolve4(domain), resolveCname(domain)])
  const ips = a.status === 'fulfilled' ? a.value : []
  return { resolves: ips.length > 0 || (cname.status === 'fulfilled' && cname.value.length > 0), ips }
}

export async function checkDomain(domain: string, slug: string, timeoutMs = 6000): Promise<DomainStatus> {
  const host = domain.trim().toLowerCase()
  const dns = await lookup(host).catch(() => ({ resolves: false, ips: [] as string[] }))
  if (!dns.resolves) return { domain: host, state: 'no_dns' }
  if (dns.ips.some(isNonPublicIPv4)) return { domain: host, state: 'elsewhere' }

  try {
    const res = await fetch(`https://${host}/.well-known/beddilo-domain`, {
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: 'application/json' },
    })
    const body = res.ok ? ((await res.json().catch(() => null)) as { slug?: unknown } | null) : null
    if (body?.slug === slug) return { domain: host, state: 'connected' }
    // Vercel's own "deployment not found" page means the DNS reaches the
    // platform but the domain isn't attached to the project yet.
    if (res.headers.get('server')?.toLowerCase() === 'vercel' && !body) return { domain: host, state: 'not_ready' }
    return { domain: host, state: 'elsewhere' }
  } catch {
    // DNS answers but HTTPS doesn't: no certificate (yet) or nothing listening.
    return { domain: host, state: 'not_ready' }
  }
}
