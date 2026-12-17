import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * The login behind a staff or guest record, if this property may set a new
 * password on it; otherwise null.
 *
 * Staff and guests are matched to existing accounts by email, whoever those
 * belong to. Resetting one would hand this property someone else's login:
 * another property's owner, a guest elsewhere, a platform admin. So only a
 * login used solely as this property's staff (or guest) qualifies; everyone
 * else keeps their own password.
 *
 * Send the new password only to the returned `email`. The address on the
 * staff or guest record is editable.
 *
 * Needs an unscoped service-role client, because it looks across properties.
 * Returns null when any lookup fails.
 */
export async function resettableLogin(
  admin: SupabaseClient<any>,
  { userId, tenantId, kind }: { userId: string; tenantId: string; kind: 'staff' | 'guest' },
): Promise<{ email: string; createdHere: boolean } | null> {
  const [memberships, stays, platform, login] = await Promise.all([
    admin.from('tenant_members').select('tenant_id, role').eq('user_id', userId),
    admin.from('occupants').select('tenant_id').eq('user_id', userId),
    admin.from('platform_admins').select('user_id').eq('user_id', userId),
    admin.auth.admin.getUserById(userId),
  ])
  if (memberships.error || stays.error || platform.error || login.error) return null
  const user = login.data.user
  if (!user?.email || platform.data?.length) return null

  const jobs = (memberships.data ?? []) as { tenant_id: string; role: string }[]
  const guestOf = (stays.data ?? []) as { tenant_id: string }[]
  // Made by this property's own "add" form, not by the person themselves.
  const createdHere = user.user_metadata?.tenant_id === tenantId

  const usedOnlyHere = kind === 'staff'
    ? guestOf.length === 0 && jobs.length > 0 && jobs.every((m) => m.tenant_id === tenantId && m.role !== 'owner')
    : jobs.length === 0 && (guestOf.length > 0 ? guestOf.every((o) => o.tenant_id === tenantId) : createdHere)

  return usedOnlyHere ? { email: user.email, createdHere } : null
}
