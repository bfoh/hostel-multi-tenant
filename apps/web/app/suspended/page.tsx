import type { Metadata } from 'next'
import { Mail, PauseCircle } from 'lucide-react'
import Link from 'next/link'
import { CONTACT_EMAIL } from '@/lib/brand'
import { StatusPage, authPrimaryButtonClass } from '@/components/auth/auth-ui'

export const metadata: Metadata = {
  title: 'Account suspended',
}

/* Shown (by middleware) on a property's own site, to every visitor, while
   its account is inactive, so it uses the one public status-page theme
   like sign-in, offline and the 404. One action, "Email support", with
   the address in small print under it. There's no "Pay now" (or sign-out):
   middleware rewrites every page of a suspended property, billing
   included, to this one, so no pay page is reachable from here. */
export default function MaintenancePage() {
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
          <p className="text-[14px] text-bd-slate">
            Owner?{' '}
            <Link
              href="/settings/billing"
              className="bd-focus inline-flex min-h-11 items-center rounded-sm font-semibold text-bd-ink underline underline-offset-4"
            >
              Sign in and pay
            </Link>{' '}
            to turn the account back on.
          </p>
          {/* The address in small print under the button, for anyone without a
              mail app on this device. Text, not a second link. */}
          <p className="text-[14px] text-bd-slate">
            or write to <span className="whitespace-nowrap font-semibold text-bd-ink">{CONTACT_EMAIL.support}</span>
          </p>
        </>
      }
    >
      This property’s account is suspended for now. If you’re the owner, it’s usually because the
      trial has ended or a payment is due. Email us and we’ll sort it out.
    </StatusPage>
  )
}
