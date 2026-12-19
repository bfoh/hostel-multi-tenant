import { sendEmail, trialExpiredHtml } from '@/lib/email'
import { bareRootDomain } from '@/lib/tenant/host-classification'

/** The tenant's billing page, where the trial emails send the owner. */
export function trialBillingUrl(slug: string): string {
  const appDomain = bareRootDomain(process.env.NEXT_PUBLIC_APP_DOMAIN ?? 'gh-hostels.com')
  const protocol  = appDomain.includes('localhost') ? 'http' : 'https'
  return `${protocol}://${slug}.${appDomain}/settings/billing`
}

/**
 * The owner's sign-in email (tenant_members role 'owner' → auth.users),
 * falling back to tenants.contact_email, since not every owner sets one.
 */
export async function resolveOwnerEmail(
  admin: any,
  tenantId: string,
  contactEmailFallback: string | null,
): Promise<string | null> {
  const { data: member } = await admin
    .from('tenant_members')
    .select('user_id')
    .eq('tenant_id', tenantId)
    .eq('role', 'owner')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle()

  if (member?.user_id) {
    try {
      const { data } = await admin.auth.admin.getUserById(member.user_id)
      const email = data?.user?.email ?? null
      if (email) return email
    } catch (err) {
      console.error('[trial-emails] owner lookup failed:', err)
    }
  }

  return contactEmailFallback
}

export interface TrialTenantForEmail {
  name: string
  slug: string
  primary_color: string | null
  logo_url: string | null
}

/** "Your trial has ended", as the nightly job sends it. */
export function sendTrialExpiredEmail(to: string, t: TrialTenantForEmail) {
  return sendEmail({
    to,
    subject:    `Your ${t.name} trial has ended`,
    senderName: t.name,
    html: trialExpiredHtml({
      hostelName:   t.name,
      primaryColor: t.primary_color ?? '#1B4F72',
      logoUrl:      t.logo_url,
      billingUrl:   trialBillingUrl(t.slug),
    }),
  })
}
