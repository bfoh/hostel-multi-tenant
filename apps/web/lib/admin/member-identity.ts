/**
 * Name and email of a property member, read from their sign-in account.
 * tenant_members has no name or email columns, so the platform admin pages
 * look each member's account up with the service-role client.
 */

export interface MemberIdentity {
  name: string | null
  email: string | null
}

interface AuthUserLike {
  email?: string | null
  user_metadata?: Record<string, unknown> | null
}

export function memberIdentity(user: AuthUserLike | null | undefined): MemberIdentity {
  if (!user) return { name: null, email: null }
  const meta = user.user_metadata ?? {}
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : '')
  const name = [str(meta.first_name), str(meta.last_name)].filter(Boolean).join(' ')
    || str(meta.full_name)
    || str(meta.name)
  return { name: name || null, email: user.email || null }
}
