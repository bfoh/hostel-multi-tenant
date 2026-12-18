import type { Metadata } from 'next'

import { AlertCircle, MailCheck } from 'lucide-react'

import { AuthPage, StatusCard, authPrimaryButtonClass, statusSecondaryClass } from '@/components/auth/auth-ui'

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
      {valid ? (
        <StatusCard
          icon={<MailCheck className="h-7 w-7" aria-hidden="true" />}
          title="Confirm your account"
          primary={
            <form method="POST" action="/auth/callback" className="w-full">
              <input type="hidden" name="token_hash" value={token_hash} />
              <input type="hidden" name="type" value={type} />
              <button type="submit" className={authPrimaryButtonClass}>
                Confirm my account
              </button>
            </form>
          }
          secondary={<a href="/login" className={statusSecondaryClass()}>Back to sign in</a>}
        >
          Press the button to activate your account and carry on setting up your property.
        </StatusCard>
      ) : (
        <StatusCard
          tone="danger"
          icon={<AlertCircle className="h-7 w-7" aria-hidden="true" />}
          title="This link doesn’t work"
          primary={<a href="/login" className={authPrimaryButtonClass}>Go to sign in</a>}
        >
          Part of the link is missing. Sign in instead: if your account still needs confirming, we’ll offer
          to send a new email.
        </StatusCard>
      )}
    </AuthPage>
  )
}
