import { getRedis } from '@/lib/tenant/resolve'

/**
 * Whether a property's custom domain really opens that property on Beddilo
 * right now: it answers /.well-known/beddilo-domain with the property's slug.
 * Used before sending a signed-in owner to their domain, so a domain that was
 * saved but never pointed here (or not yet attached, with no certificate)
 * doesn't strand them on a browser error page.
 *
 * Edge-safe (fetch only). Answers are cached: a working domain for 10
 * minutes, a failing one for 2, in Redis when configured and in memory too.
 */
const OK_TTL = 600
const FAIL_TTL = 120
const memory = new Map<string, { ok: boolean; until: number }>()

export async function customDomainServes(
  domain: string,
  slug: string,
  opts: { fetchImpl?: typeof fetch; timeoutMs?: number; now?: number } = {},
): Promise<boolean> {
  const host = domain.trim().toLowerCase()
  if (!host || !slug) return false
  const key = `domain-serves:${host}:${slug}`
  const now = opts.now ?? Date.now()

  const remembered = memory.get(key)
  if (remembered && remembered.until > now) return remembered.ok
  const r = getRedis()
  if (r) {
    try {
      const cached = await r.get<boolean>(key)
      if (typeof cached === 'boolean') {
        memory.set(key, { ok: cached, until: now + 30_000 })
        return cached
      }
    } catch {
      /* Redis down: check directly */
    }
  }

  let ok = false
  try {
    const res = await (opts.fetchImpl ?? fetch)(`https://${host}/.well-known/beddilo-domain`, {
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(opts.timeoutMs ?? 2500),
      headers: { accept: 'application/json' },
    })
    const body = res.ok ? ((await res.json().catch(() => null)) as { slug?: unknown } | null) : null
    ok = body?.slug === slug
  } catch {
    ok = false // no DNS, no certificate, or nothing answering in time
  }

  const ttl = ok ? OK_TTL : FAIL_TTL
  memory.set(key, { ok, until: now + ttl * 1000 })
  if (r) {
    try {
      await r.set(key, ok, { ex: ttl })
    } catch {
      /* best effort */
    }
  }
  return ok
}

/** For tests: forget cached answers. */
export function forgetDomainChecks(): void {
  memory.clear()
}
