import type { Metadata } from 'next'

import { AlertCircle, MailCheck } from 'lucide-react'

import { AuthPage, AuthStatusIcon, authLinkClass, authPrimaryButtonClass } from '@/components/auth/auth-ui'

export const metadata: Metadata = { title: 'Confirm your account' }
export const dynamic = 'force-dynamic'

/**
 * Email confirmation landing. The activation email links here (a plain GET,
 * which email scanners may prefetch harmlessly). Verification only happens
 * when the user submits the form below — a POST to /auth/callback — so a
 * prefetch can't burn the single-use token.
 */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string }>
}) {
  const { token_hash = '', type = 'signup' } = await searchParams
  const valid = !!token_hash

  return (
    <AuthPage>
      <div className="text-center">
        <AuthStatusIcon tone={valid ? 'default' : 'danger'}>
          {valid
            ? <MailCheck className="h-7 w-7" aria-hidden="true" />
            : <AlertCircle className="h-7 w-7" aria-hidden="true" />}
        </AuthStatusIcon>
        <h1 className="mt-5 font-display text-[28px] font-bold leading-[1.08] tracking-[-0.03em] text-bd-ink sm:text-[32px]">
          {valid ? 'Confirm your account' : 'Invalid link'}
        </h1>

        {valid ? (
          <>
            <p className="mt-2 text-[15px] leading-relaxed text-bd-slate sm:text-[16px]">
              Click below to activate your account and continue setting up your property.
            </p>
            <form method="POST" action="/auth/callback" className="mt-6">
              <input type="hidden" name="token_hash" value={token_hash} />
              <input type="hidden" name="type" value={type} />
              <button type="submit" className={authPrimaryButtonClass}>
                Confirm my account
              </button>
            </form>
          </>
        ) : (
          <p className="mt-2 text-[15px] leading-relaxed text-bd-slate sm:text-[16px]">
            This confirmation link is missing its token. Request a new one from the
            login page using “Resend confirmation email”.
          </p>
        )}

        <a href="/login" className={`${authLinkClass} mt-5 inline-flex min-h-[44px] items-center text-[15px]`}>
          ← Back to sign in
        </a>
      </div>
    </AuthPage>
  )
}
