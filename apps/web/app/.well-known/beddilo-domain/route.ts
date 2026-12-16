import { headers } from 'next/headers'
import { NextResponse } from 'next/server'

/**
 * Which property this host belongs to, for the custom-domain status check
 * (lib/domains/status.ts): a domain is "connected" when it answers here
 * with its own property's slug. Middleware resolves the tenant from the
 * host and sets x-tenant-slug (public data, already in every listing URL);
 * the platform's own hosts answer with null.
 */
export const dynamic = 'force-dynamic'

export async function GET() {
  const slug = (await headers()).get('x-tenant-slug')
  return NextResponse.json({ slug: slug || null }, { headers: { 'Cache-Control': 'no-store' } })
}
