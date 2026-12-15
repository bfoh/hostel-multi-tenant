import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendEmail } from '@/lib/email'
import { CONTACT_EMAIL } from '@/lib/brand'
import { DELETE_CONFIRMATION, ERASE_WITHIN_DAYS } from '@/lib/account/deletion'

/** About 100 years: Supabase has no "permanent" ban. */
const BAN_FOREVER = '876000h'

/**
 * POST /api/account/delete — the signed-in person deletes their own account
 * (App Store 5.1.1(v), Google Play account-deletion policy).
 *
 * Straight away: every session is signed out, sign-in is blocked, property
 * memberships are deactivated and push devices removed. The request is
 * recorded (account_deletion_requests) and support is emailed, so the team
 * erases the remaining personal details within 30 days — the timeline
 * /account/delete promises. Booking and payment records a property must
 * keep by law stay with that property.
 *
 * Listed in middleware NO_AUTH_PATHS (residents and owners alike must
 * reach it); it authenticates the caller itself.
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Sign in to delete your account.' }, { status: 401 })

  const body = (await req.json().catch(() => null)) as { confirm?: unknown; reason?: unknown } | null
  if (body?.confirm !== DELETE_CONFIRMATION) {
    return NextResponse.json({ error: `Type ${DELETE_CONFIRMATION} to confirm.` }, { status: 400 })
  }
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 1000) || null : null

  const admin = createAdminClient() as any

  const [{ data: memberships }, { data: occupantRows }] = await Promise.all([
    admin.from('tenant_members').select('role').eq('user_id', user.id).eq('is_active', true),
    admin.from('occupants').select('id').eq('user_id', user.id).limit(1),
  ])
  const roles = [
    ...new Set<string>([
      ...((memberships ?? []) as Array<{ role: string }>).map((m) => m.role),
      ...((occupantRows ?? []).length ? ['occupant'] : []),
    ]),
  ]

  const { error: recordError } = await admin.from('account_deletion_requests').insert({
    user_id: user.id,
    email:   user.email ?? null,
    roles,
    reason,
  })
  if (recordError) {
    console.error('[account/delete] could not record request', recordError)
    return NextResponse.json({ error: 'Something went wrong. Nothing was deleted; please try again.' }, { status: 500 })
  }

  // Sign out everywhere while the session is still valid, then lock the door.
  await supabase.auth.signOut({ scope: 'global' }).catch(() => undefined)
  await Promise.all([
    admin.from('tenant_members').update({ is_active: false }).eq('user_id', user.id),
    admin.from('device_push_tokens').delete().eq('user_id', user.id),
    admin.from('push_subscriptions').delete().eq('user_id', user.id),
  ])
  const { error: banError } = await admin.auth.admin.updateUserById(user.id, { ban_duration: BAN_FOREVER })
  if (banError) console.error('[account/delete] ban failed', banError)

  void sendEmail({
    to: CONTACT_EMAIL.support,
    subject: 'Account deletion request',
    html:
      `<p>A user deleted their account in Beddilo. Their sign-in is closed. ` +
      `Erase their personal details within ${ERASE_WITHIN_DAYS} days and mark the request completed ` +
      `(account_deletion_requests.completed_at).</p>` +
      `<p>User ID: ${user.id}<br>Roles: ${roles.join(', ') || 'none'}</p>`,
  })

  const res = NextResponse.json({ ok: true })
  // Belt and braces: clear the Supabase auth cookies on this host.
  for (const c of req.cookies.getAll()) {
    if (c.name.startsWith('sb-')) res.cookies.set(c.name, '', { maxAge: 0, path: '/' })
  }
  return res
}
