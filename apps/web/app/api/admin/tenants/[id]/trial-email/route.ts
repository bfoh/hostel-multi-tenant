import { NextResponse, type NextRequest } from 'next/server'

import { createAdminClient } from '@/lib/supabase/admin'
import { requireSuperAdmin } from '@/lib/auth/require-super-admin'
import { resolveOwnerEmail, sendTrialExpiredEmail } from '@/lib/trial/emails'

/**
 * Platform admin: send the "Your trial has ended" email again, exactly as
 * the nightly trial-expiry job sends it, to the same recipient. Only for a
 * property whose trial has ended.
 */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireSuperAdmin()
  if (!user) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await params
  const admin = createAdminClient() as any
  const { data: t } = await admin
    .from('tenants')
    .select('id, name, slug, status, primary_color, logo_url, contact_email')
    .eq('id', id)
    .maybeSingle()

  if (!t) return NextResponse.json({ error: 'Property not found' }, { status: 404 })
  if (t.status !== 'trial_expired') {
    return NextResponse.json({ error: 'This property’s trial hasn’t ended, so there is nothing to resend.' }, { status: 409 })
  }

  const to = await resolveOwnerEmail(admin, t.id, t.contact_email)
  if (!to) return NextResponse.json({ error: 'This property has no owner email to send to.' }, { status: 422 })

  const sent = await sendTrialExpiredEmail(to, t)
  if (!sent.ok) return NextResponse.json({ error: 'The email service refused the email. Try again shortly.' }, { status: 502 })

  return NextResponse.json({ ok: true, sentTo: to })
}
