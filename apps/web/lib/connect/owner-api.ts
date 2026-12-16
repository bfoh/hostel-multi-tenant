import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { requireTenantRole } from '@/lib/auth/tenant-role'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'

/** Connecting another system exposes guest data and moves bookings, so
 *  Settings → Integrations is for owners and managers only. */
export const CONNECT_ROLES = ['owner', 'manager'] as const

/** The tenant and a tenant-scoped client, or a 401/403 response. */
export async function ownerContext(): Promise<
  { tenantId: string; userId: string; supabase: any } | NextResponse
> {
  const tenantId = (await headers()).get('x-tenant-id')
  if (!tenantId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const role = await requireTenantRole(tenantId, CONNECT_ROLES)
  if (role instanceof NextResponse) return role
  return { tenantId, userId: role.userId, supabase: await createTenantAdminClientFromHeaders() }
}
