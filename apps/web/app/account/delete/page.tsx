import type { Metadata } from 'next'
import Link from 'next/link'
import { LegalLayout, Section } from '@/components/public/legal-layout'
import { DeleteAccountForm } from '@/components/account/delete-account-form'
import { createClient } from '@/lib/supabase/server'
import { CONTACT_EMAIL, SITE_URL } from '@/lib/brand'
import { ERASE_WITHIN_DAYS } from '@/lib/account/deletion'

export const metadata: Metadata = {
  title: { absolute: 'Delete your account — Beddilo' },
  description: 'How to delete your Beddilo account and what happens to your data.',
  alternates: { canonical: `${SITE_URL}/account/delete` },
}

export const dynamic = 'force-dynamic'

/**
 * Account deletion, in the app and on the web. This URL is also the
 * "delete account" link the Google Play listing asks for, so it explains
 * the process to people who aren't signed in too.
 */
export default async function DeleteAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ done?: string }>
}) {
  const { done } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <LegalLayout
      id="delete-heading"
      eyebrow="Your account"
      title={done ? 'Your account is deleted' : 'Delete your account'}
      lead={done
        ? 'You’ve been signed out everywhere and can’t sign in again with this account.'
        : 'Close your Beddilo account and have your personal details erased.'}
    >
      {done ? (
        <Section heading="What happens next">
          <p>
            We erase your name, phone number and email within {ERASE_WITHIN_DAYS} days. Thank you
            for using Beddilo.
          </p>
          <p className="pt-2">
            <Link href="/" className="bd-btn-secondary bd-focus">Back to Beddilo</Link>
          </p>
        </Section>
      ) : (
        <>
          <Section heading="What deleting does">
            <ol className="divide-y divide-bd-ink/[0.08] border-y border-bd-ink/[0.08]">
              {[
                ['Straight away', <>You’re signed out on every device and can’t sign in again. Notifications stop.</>],
                [`Within ${ERASE_WITHIN_DAYS} days`, <>We erase your name, phone number, email and photos from Beddilo.</>],
                ['What stays', <>Booking, payment and invoice records a property must keep by law (for tax and accounting). They stay with that property and are no longer linked to a login.</>],
                ['Property owners', <>Your staff keep their own accounts. If you want your property’s listing and records removed too, tell us below or email <a href={`mailto:${CONTACT_EMAIL.support}`}>{CONTACT_EMAIL.support}</a>.</>],
              ].map(([when, what]) => (
                <li key={String(when)} className="grid gap-1 py-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-6">
                  <span className="font-semibold text-bd-ink">{when}</span>
                  <span>{what}</span>
                </li>
              ))}
            </ol>
          </Section>

          {user ? (
            <Section heading="Delete my account">
              <p>
                You’re signed in as <strong>{user.email ?? user.phone ?? 'this account'}</strong>.
                This can’t be undone.
              </p>
              <DeleteAccountForm />
            </Section>
          ) : (
            <Section heading="How to delete your account">
              <p>
                Sign in, then come back to this page (in the app: Profile or More → Delete account).
              </p>
              <div className="flex flex-col gap-3 pt-1 sm:flex-row">
                <Link href="/login?next=/account/delete" className="bd-btn-primary bd-focus">
                  Sign in to delete your account
                </Link>
              </div>
              <p className="pt-2">
                Can’t sign in? Email <a href={`mailto:${CONTACT_EMAIL.support}`}>{CONTACT_EMAIL.support}</a> from
                the email address on your account, or with the phone number you booked with, and we’ll
                delete it within {ERASE_WITHIN_DAYS} days.
              </p>
            </Section>
          )}
        </>
      )}
    </LegalLayout>
  )
}
