import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { resolveMobileContextForTenant } from '@/lib/auth/mobile-context'
import { MobileAppHeader, MobileMain } from '@/components/owner-mobile/mobile-shell'
import { StaffMobileBottomNav } from '@/components/staff-mobile/bottom-nav'

export const dynamic = 'force-dynamic'

/**
 * Role gate for the mobile-first staff portal — every tenant_members role
 * except 'owner' (which has its own dedicated mobile home; see
 * app/(owner-mobile)) and 'occupant' (occupant-portal). Mirrors
 * OwnerMobileLayout's gating pattern.
 */
export default async function StaffMobileLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const h        = await headers()
  const tenantId = h.get('x-tenant-id')
  const ctx      = await resolveMobileContextForTenant(user.id, tenantId)

  if (ctx.role === 'owner')    redirect('/owner-mobile')
  if (ctx.role === 'occupant') redirect('/occupant-portal')
  if (!ctx.role || !ctx.tenantId) redirect('/login')

  const tenantName  = h.get('x-tenant-name') ?? 'Beddilo'
  const tenantLogo  = h.get('x-tenant-logo')

  return (
    <div className="min-h-screen bg-background">
      <MobileAppHeader name={tenantName} logo={tenantLogo} role={ctx.role.replace('_', ' ')} />
      <MobileMain>{children}</MobileMain>
      <StaffMobileBottomNav userId={user.id} role={ctx.role} />
    </div>
  )
}
