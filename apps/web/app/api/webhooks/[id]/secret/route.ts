import { NextResponse, type NextRequest } from 'next/server'
import { headers } from 'next/headers'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { requireTenantRole } from '@/lib/auth/tenant-role'

const WEBHOOK_ROLES = ['owner', 'manager'] as const

/**
 * GET /api/webhooks/{id}/secret — the endpoint's signing secret, so the
 * receiving system can check X-Beddilo-Signature. Owners and managers only,
 * never cached.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const h = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const role = await requireTenantRole(tenantId, WEBHOOK_ROLES)
  if (role instanceof NextResponse) return role

  const supabase = await createTenantAdminClientFromHeaders()
  const { data, error } = await supabase
    .from('webhook_endpoints')
    .select('secret')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data?.secret) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ secret: data.secret }, { headers: { 'Cache-Control': 'no-store' } })
}
