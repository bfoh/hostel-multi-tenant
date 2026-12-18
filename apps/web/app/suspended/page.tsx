import type { Metadata } from 'next'
import { CreditCard, Mail, PauseCircle } from 'lucide-react'
import Link from 'next/link'
import { CONTACT_EMAIL } from '@/lib/brand'
import { StatusPage, authPrimaryButtonClass } from '@/components/auth/auth-ui'
import { looksSignedIn } from '@/components/auth/session-hint'
import { buttonVariants } from '@/components/ui/button'

export const metadata: Metadata = {
  title: 'Account suspended',
}

/* Shown (by middleware) on a property's own site while its account is
   inactive. Middleware still lets a suspended owner sign in and open
   /settings/billing to pay.
   - Signed in (an owner, in practice): the teal owner frame, no header
     links, one way out: pay. Support is a small line under it.
   - Signed out (guests, or the owner before signing in): the public frame,
     "Email support", then "Owner? Sign in and pay" and the address as text. */
export default async function MaintenancePage() {
  if (await looksSignedIn()) {
    return (
      <StatusPage
        theme="app"
        homeLink={false}
        tone="warning"
        icon={<PauseCircle className="h-7 w-7" aria-hidden="true" />}
        title="This account is suspended"
        primary={
          <Link href="/settings/billing" className={buttonVariants({ size: 'lg', block: true })}>
            <CreditCard aria-hidden="true" />
            Pay to turn it back on
          </Link>
        }
        secondary={
          <p className="text-[14px] text-text-secondary">
            Questions?{' '}
            <a
              href={`mailto:${CONTACT_EMAIL.support}?subject=Account%20Suspended`}
              className="inline-flex min-h-11 items-center whitespace-nowrap font-medium text-brand-text underline underline-offset-4"
            >
              {CONTACT_EMAIL.support}
            </a>
          </p>
        }
      >
        It’s usually because the trial has ended or a payment is due. Pay from Billing and everything
        comes back as it was.
      </StatusPage>
    )
  }

  return (
    <StatusPage
      tone="warning"
      icon={<PauseCircle className="h-7 w-7" aria-hidden="true" />}
      title="This account is suspended"
      primary={
        <a
          href={`mailto:${CONTACT_EMAIL.support}?subject=Account%20Suspended`}
          className={authPrimaryButtonClass}
        >
          <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
          Email support
        </a>
      }
      secondary={
        <>
          {/* The address in small print under the button, for anyone without a
              mail app on this device. Text, not a second link. */}
          <p className="text-[14px] text-bd-slate">
            or write to <span className="whitespace-nowrap font-semibold text-bd-ink">{CONTACT_EMAIL.support}</span>
          </p>
          <p className="text-[14px] text-bd-slate">
            Owner?{' '}
            <Link
              href="/settings/billing"
              className="bd-focus inline-flex min-h-11 items-center rounded-sm font-semibold text-bd-violet underline decoration-bd-violet/30 underline-offset-4 hover:decoration-current"
            >
              Sign in and pay
            </Link>{' '}
            to turn the account back on.
          </p>
        </>
      }
    >
      This property’s account is suspended for now. If you’re the owner, it’s usually because the
      trial has ended or a payment is due. Email us and we’ll sort it out.
    </StatusPage>
  )
}
