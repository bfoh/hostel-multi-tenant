import type { Metadata } from 'next'
import Link from 'next/link'
import { AlertTriangle, Mail } from 'lucide-react'
import { CONTACT_EMAIL } from '@/lib/brand'
import { BeddiloWordmark } from '@/components/brand/beddilo-logo'
import { PageHero } from '@/components/marketplace/page-hero'

export const metadata: Metadata = {
  title: 'Account Suspended',
}

/* Shown (by middleware) on a property's own site while its account is
   inactive, so it carries Beddilo's look rather than the property's theme:
   the logo, the compact slanted band and one white panel with the two ways
   forward. */
export default function MaintenancePage() {
  return (
    <div className="min-h-[100dvh] bg-white text-bd-ink antialiased">
      <header className="mx-auto flex h-16 max-w-6xl items-center px-5 sm:px-6">
        <BeddiloWordmark className="h-7 w-auto text-bd-plum" />
      </header>

      <main>
        <PageHero id="suspended-heading" size="compact" title="Account suspended">
          <div className="max-w-xl rounded-[24px] bg-white p-5 shadow-[0_24px_48px_-20px_rgba(34,20,48,0.35),0_0_0_1px_rgba(34,20,48,0.06)] sm:p-8">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-bd-peach-100 text-bd-peach-700">
              <AlertTriangle className="h-6 w-6" strokeWidth={1.7} aria-hidden="true" />
            </span>
            <p className="mt-4 text-[16px] leading-relaxed text-bd-ink">
              This property&apos;s account has been temporarily suspended.
              If you&apos;re the owner, this is usually because your trial has
              ended or there&apos;s an outstanding balance.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a
                href={`mailto:${CONTACT_EMAIL.support}?subject=Account%20Suspended`}
                className="bd-btn-primary bd-focus"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Contact support
              </a>
              <Link href="/" className="bd-btn-secondary bd-focus">
                Go to Beddilo
              </Link>
            </div>

            <p className="mt-6 border-t border-bd-ink/[0.08] pt-5 text-[14px] leading-relaxed text-bd-slate">
              Owner?{' '}
              <Link
                href="/settings/billing"
                className="bd-focus rounded-sm font-semibold text-bd-violet underline decoration-bd-violet/30 underline-offset-4 hover:decoration-bd-violet"
              >
                Sign in and pay
              </Link>{' '}
              to turn the account back on.
            </p>

            <p className="mt-3 text-[14px] leading-relaxed text-bd-slate">
              If you believe this is an error, reach out to{' '}
              <a
                href={`mailto:${CONTACT_EMAIL.support}`}
                className="bd-focus break-all rounded-sm font-semibold text-bd-violet underline decoration-bd-violet/30 underline-offset-4 hover:decoration-bd-violet"
              >
                {CONTACT_EMAIL.support}
              </a>
            </p>
          </div>
        </PageHero>
      </main>
    </div>
  )
}
