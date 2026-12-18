import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { resolveMobileContextForTenant } from '@/lib/auth/mobile-context'
import { MobileAppHeader, MobileMain } from '@/components/owner-mobile/mobile-shell'
import { OwnerMobileBottomNav } from '@/components/owner-mobile/bottom-nav'

export const dynamic = 'force-dynamic'

/**
 * Expanded owner mobile home — bottom-nav shell for the full owner day
 * (Today/Bookings/Finance/Listing/More), replacing /owner-digest as the
 * mobile app's owner landing target. /owner-digest itself is left
 * unchanged (still reachable, still gated the same way) so existing push
 * deep links keep working; this shell's "Today" tab reuses its DigestCard
 * content directly instead of redirecting through it.
 */
export default async function OwnerMobileLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const h        = await headers()
  const tenantId = h.get('x-tenant-id')
  const ctx      = await resolveMobileContextForTenant(user.id, tenantId)

  if (ctx.role === 'occupant')                      redirect('/occupant-portal')
  if (ctx.role && ctx.role !== 'owner')              redirect('/staff-mobile')
  if (!ctx.role || !ctx.tenantId)                    redirect('/login')

  const tenantName  = h.get('x-tenant-name') ?? 'Beddilo'
  const tenantLogo  = h.get('x-tenant-logo')

  return (
    <div className="min-h-screen bg-background">
      <MobileAppHeader name={tenantName} logo={tenantLogo} role={'Owner'} />
      <MobileMain>{children}</MobileMain>
      <OwnerMobileBottomNav userId={user.id} />
    </div>
  )
}
