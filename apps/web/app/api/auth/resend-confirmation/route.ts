import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendEmail, confirmAccountHtml } from '@/lib/email'
import { authLimiter, enforceRateLimit, mayEmail } from '@/lib/rate-limit'

/**
 * POST /api/auth/resend-confirmation   body: { email }
 *
 * Re-sends the account-activation email via Brevo (our provider) instead of
 * Supabase's built-in SMTP. Uses admin.generateLink({ type: 'magiclink' }),
 * which mints an activation link WITHOUT dispatching Supabase's own email;
 * clicking it confirms the email, signs the user in, and lands on
 * /auth/callback where the tenant is provisioned — same destination as the
 * original signup confirmation.
 *
 * Always responds 200 — never reveal whether an account exists.
 */
export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(authLimiter, req, 'resend-confirmation')
  if (limited) return limited

  let body: { email?: string }
  try { body = await req.json() } catch { return NextResponse.json({ ok: true }) }

  const email = body.email?.trim().toLowerCase()
  if (!email || !/^[^@]+@[^@]+\.[^@]+$/.test(email)) {
    return NextResponse.json({ ok: true })
  }

  // Too many emails to this address this hour: stay silent (no leak).
  if (!(await mayEmail(email))) return NextResponse.json({ ok: true })

  const admin = createAdminClient()

  const host   = req.headers.get('host') ?? ''
  const proto  = host.includes('localhost') ? 'http' : 'https'
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? (host ? `${proto}://${host}` : '')
  const redirectTo = `${appUrl}/auth/callback`

  try {
    const { data, error } = await admin.auth.admin.generateLink({
      type:    'magiclink',
      email,
      options: { redirectTo },
    })

    // Build a verifyOtp URL from the token_hash (the raw action_link relies on
    // PKCE, which breaks for admin-generated links). /auth/callback handles it.
    const props = data?.properties as { hashed_token?: string; verification_type?: string; action_link?: string } | undefined
    const confirmUrl = props?.hashed_token
      ? `${appUrl}/auth/confirm?token_hash=${props.hashed_token}&type=${props.verification_type ?? 'magiclink'}`
      : props?.action_link
    // No such user, already-confirmed edge, or generateLink failed — respond
    // ok anyway so we never leak account existence.
    if (error || !confirmUrl) {
      return NextResponse.json({ ok: true })
    }

    const hostelName = (data.user?.user_metadata?.hostel_name as string | undefined)?.trim() || 'your property'

    await sendEmail({
      to:         email,
      subject: `Confirm your email for ${hostelName} on Beddilo`,
      senderName: 'Beddilo',
      html: confirmAccountHtml({ propertyName: hostelName, confirmUrl }),
    })
  } catch (err) {
    console.error('[resend-confirmation]', err instanceof Error ? err.message : err)
    // Still ok — don't leak server state.
  }

  return NextResponse.json({ ok: true })
}
