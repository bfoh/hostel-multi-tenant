/**
 * Custom-domain helpers that are safe in the browser: the status names and
 * the DNS record a domain needs. The live check is lib/domains/status.ts.
 */

export type DomainState =
  /** Reachable over HTTPS and serving this property. */
  | 'connected'
  /** No DNS record: the domain doesn't point anywhere yet. */
  | 'no_dns'
  /** DNS is set, but HTTPS doesn't answer as Beddilo yet (certificate still
   *  being issued, or the domain not yet activated on the platform). */
  | 'not_ready'
  /** Reachable, but showing some other website. */
  | 'elsewhere'

export interface DomainStatus {
  domain: string
  state: DomainState
}

/** Second-level suffixes under which the registrable domain has three labels. */
const MULTI_LABEL_SUFFIXES = new Set([
  'com.gh', 'edu.gh', 'org.gh', 'gov.gh', 'net.gh', 'mil.gh',
  'co.uk', 'org.uk', 'ac.uk', 'com.ng', 'co.za', 'co.ke',
])

/** The DNS record that points `domain` at Beddilo (Vercel). A root domain
 *  can't hold a CNAME, so it gets Vercel's A record instead. */
export function dnsRecordFor(domain: string): { type: 'A' | 'CNAME'; name: string; value: string } {
  const labels = domain.toLowerCase().split('.')
  const suffix = labels.slice(-2).join('.')
  const rootLabels = MULTI_LABEL_SUFFIXES.has(suffix) ? 3 : 2
  if (labels.length <= rootLabels) return { type: 'A', name: '@', value: '76.76.21.21' }
  return { type: 'CNAME', name: labels.slice(0, labels.length - rootLabels).join('.'), value: 'cname.vercel-dns.com' }
}

/** Loopback, private, link-local and similar addresses: never fetched, so a
 *  domain can't be used to make this server call into a private network. */
export function isNonPublicIPv4(ip: string): boolean {
  const p = ip.split('.').map(Number)
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true
  const [a, b] = p
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  )
}
