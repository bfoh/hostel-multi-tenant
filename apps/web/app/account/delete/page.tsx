import type { Metadata } from 'next'
import Link from 'next/link'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { PageHero } from '@/components/marketplace/page-hero'
import { Section, Bullets } from '@/components/public/legal-layout'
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
    <div className="min-h-screen bg-white text-bd-ink antialiased">
      <MarketplaceNav />
      <main>
        <PageHero
          id="delete-heading"
          size="compact"
          title={done ? 'Your account is deleted' : 'Delete your account'}
          lead={done
            ? 'You’ve been signed out everywhere and can’t sign in again with this account.'
            : 'Close your Beddilo account and have your personal details erased.'}
        />

        <div className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pb-24 sm:pt-14">
          <div className="max-w-3xl space-y-9 px-1 sm:space-y-11 sm:px-0">
            {done ? (
              <Section heading="What happens next">
                <p>
                  We erase your name, phone number and email within {ERASE_WITHIN_DAYS} days. Thank you
                  for using Beddilo.
                </p>
                <p><Link href="/">Back to Beddilo</Link></p>
              </Section>
            ) : (
              <>
                <Section heading="What deleting does">
                  <Bullets items={[
                    <><strong>Straight away:</strong> you’re signed out on every device and can’t sign in again. Notifications stop.</>,
                    <><strong>Within {ERASE_WITHIN_DAYS} days:</strong> we erase your name, phone number, email and photos from Beddilo.</>,
                    <><strong>What stays:</strong> booking, payment and invoice records a property must keep by law (for tax and accounting). They stay with that property and are no longer linked to a login.</>,
                    <><strong>Property owners:</strong> your staff keep their own accounts. If you want your property’s listing and records removed too, tell us below or email <a href={`mailto:${CONTACT_EMAIL.support}`}>{CONTACT_EMAIL.support}</a>.</>,
                  ]} />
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
                      <Link href="/login?next=/account/delete">Sign in</Link>, then come back to this page
                      (in the app: Profile or More → Delete account).
                    </p>
                    <p>
                      Can’t sign in? Email <a href={`mailto:${CONTACT_EMAIL.support}`}>{CONTACT_EMAIL.support}</a> from
                      the email address on your account, or with the phone number you booked with, and we’ll
                      delete it within {ERASE_WITHIN_DAYS} days.
                    </p>
                  </Section>
                )}
              </>
            )}
          </div>
        </div>
      </main>
      <MarketplaceFooter />
    </div>
  )
}
