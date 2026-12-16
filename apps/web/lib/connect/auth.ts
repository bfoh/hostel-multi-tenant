import type { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { connectLimiter } from '@/lib/rate-limit'
import { hashApiKey, looksLikeApiKey } from '@/lib/connect/keys'
import { ConnectError, connectFail } from '@/lib/connect/respond'

/**
 * Who is calling the Connect API: the property the API key belongs to. The
 * tenant comes only from the key, never from the host or the body, so a key
 * can reach its own property's data and nothing else.
 */
export interface ConnectContext {
  keyId: string
  tenantId: string
  tenant: { id: string; slug: string; name: string; business_type: string | null }
}

export async function authenticateConnect(req: NextRequest): Promise<ConnectContext> {
  const header = req.headers.get('authorization') ?? ''
  const key = /^Bearer\s+(\S+)$/i.exec(header)?.[1] ?? ''
  if (!key) throw new ConnectError(401, 'unauthorized', 'Send your API key as "Authorization: Bearer bdl_live_…".')
  if (!looksLikeApiKey(key)) throw new ConnectError(401, 'unauthorized', 'That API key is not valid.')

  const admin = createAdminClient() as any
  const { data: row } = await admin
    .from('connect_api_keys')
    .select('id, tenant_id, revoked_at, last_used_at, tenants(id, slug, name, is_active, business_type)')
    .eq('key_hash', hashApiKey(key))
    .maybeSingle()

  if (!row || row.revoked_at) throw new ConnectError(401, 'unauthorized', 'That API key is not valid or was revoked.')
  const tenant = Array.isArray(row.tenants) ? row.tenants[0] : row.tenants
  if (!tenant?.is_active) throw new ConnectError(403, 'property_inactive', 'This property is not active on Beddilo.')

  const { success, reset } = await connectLimiter.limit(`key:${row.id}`)
  if (!success) {
    throw new ConnectError(429, 'rate_limited', 'Too many requests for this key. Slow down and retry.', {
      retry_after_seconds: Math.max(1, Math.ceil((reset - Date.now()) / 1000)),
    })
  }

  // Shown in Settings → Integrations; at most once a minute per key.
  if (!row.last_used_at || Date.now() - Date.parse(row.last_used_at) > 60_000) {
    await admin.from('connect_api_keys').update({ last_used_at: new Date().toISOString() }).eq('id', row.id).eq('tenant_id', row.tenant_id)
  }

  return {
    keyId: row.id,
    tenantId: row.tenant_id,
    tenant: { id: tenant.id, slug: tenant.slug, name: tenant.name, business_type: tenant.business_type ?? null },
  }
}

/** One line in Settings → Integrations' request log. Never fails the call. */
export async function logConnectRequest(
  ctx: Pick<ConnectContext, 'tenantId' | 'keyId'>,
  req: NextRequest,
  status: number,
  summary: string,
): Promise<void> {
  try {
    await (createAdminClient() as any).from('connect_requests').insert({
      tenant_id: ctx.tenantId,
      key_id: ctx.keyId,
      method: req.method,
      path: new URL(req.url).pathname.replace(/^\/api\/connect/, ''),
      status,
      summary: summary.slice(0, 300),
    })
  } catch (err) {
    console.error('[connect] log failed', err)
  }
}

export interface ConnectResult {
  response: NextResponse
  /** Logged for writes and failures (reads that succeed aren't, so polling doesn't flood the log). */
  summary?: string
}

/**
 * Runs a Connect handler: authenticates, turns ConnectError into the error
 * envelope, hides unexpected errors, and logs writes and failures.
 */
export async function handleConnect(
  req: NextRequest,
  handler: (ctx: ConnectContext) => Promise<ConnectResult>,
): Promise<NextResponse> {
  let ctx: ConnectContext | null = null
  try {
    ctx = await authenticateConnect(req)
    const { response, summary } = await handler(ctx)
    if (summary || req.method !== 'GET') {
      await logConnectRequest(ctx, req, response.status, summary ?? `${req.method} ok`)
    }
    return response
  } catch (err) {
    const known = err instanceof ConnectError
    if (!known) console.error('[connect] unexpected error', err)
    const status = known ? err.status : 500
    const code = known ? err.code : 'internal_error'
    const message = known ? err.message : 'Something went wrong on Beddilo. Retry, and contact support if it keeps happening.'
    if (ctx) await logConnectRequest(ctx, req, status, `${code}: ${message}`)
    const response = connectFail(status, code, message, known ? err.details : undefined)
    if (status === 429 && known && err.details && typeof err.details === 'object' && 'retry_after_seconds' in err.details) {
      response.headers.set('Retry-After', String((err.details as { retry_after_seconds: number }).retry_after_seconds))
    }
    return response
  }
}
