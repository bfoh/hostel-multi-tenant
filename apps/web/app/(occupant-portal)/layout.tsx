import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import { PropertyTheme } from '@/components/ui/property-theme'
import { BottomNav } from '@/components/occupant-portal/bottom-nav'
import { ChangePasswordBanner } from '@/components/occupant-portal/change-password-banner'

/**
 * Resident portal shell. The property's own colour leads (PropertyTheme,
 * contrast-guarded, Beddilo violet fallback). Phone: a quiet property bar
 * on top and five tabs at the bottom. Desktop (≥1024): the tabs become a
 * left rail and the content sits in a 720 px reading column.
 */
export default async function OccupantPortalLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Fetch tenant branding directly from the DB using the occupant's user_id.
  // This is authoritative and works regardless of JWT claim freshness or
  // subdomain resolution — critical for localhost dev and first-login flows.
  const admin = createAdminClient()
  const { data: occupant } = await admin
    .from('occupants')
    .select('tenant_id, tenants(name, primary_color, logo_url, food_orders_enabled)')
    .eq('user_id' as any, user.id)
    .single()

  const tenant      = Array.isArray(occupant?.tenants) ? occupant.tenants[0] : occupant?.tenants
  const tenantName  = tenant?.name         ?? 'Resident Portal'
  const tenantColor = (tenant as any)?.primary_color ?? null
  const tenantLogo  = (tenant as any)?.logo_url      ?? null
  const foodEnabled = !!(tenant as any)?.food_orders_enabled

  return (
    <PropertyTheme color={tenantColor}>
      <div data-app-shell data-portal-shell className="min-h-dvh bg-background text-text-primary">
        {/* ── Property bar ─────────────────────────────────────── */}
        {/* Keep focused fields clear of the sticky header and the tab bar
            (WCAG 2.4.11). Pages with their own fixed bars (report form,
            food) set a larger bottom value after this one. */}
        <style>{`html{scroll-padding-top:calc(3.5rem + env(safe-area-inset-top) + 8px)}@media (max-width:1023.98px){html{scroll-padding-bottom:calc(var(--tabbar-h,3.5rem) + env(safe-area-inset-bottom) + 16px)}}[data-portal-shell] :is(input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]),textarea,select):focus{border-color:rgb(var(--prop-text));box-shadow:none;outline:2px solid rgb(var(--prop-text));outline-offset:1px}[data-portal-shell] :is(input,textarea,select)[aria-invalid=true]:focus{border-color:hsl(var(--color-danger));outline-color:hsl(var(--color-danger))}`}</style>
        <header className="sticky top-0 z-30 border-b border-border bg-surface pt-[env(safe-area-inset-top)] lg:pl-[88px]">
          <div className="mx-auto flex h-14 max-w-[720px] items-center gap-3 px-4 sm:px-6">
            {tenantLogo ? (
              <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-surface">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={tenantLogo} alt="" className="size-7 object-contain" />
              </span>
            ) : (
              <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-md bg-prop text-[15px] font-semibold text-prop-ink">
                {tenantName.charAt(0)}
              </span>
            )}
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[15px] font-semibold text-text-primary">{tenantName}</p>
              <p className="text-xs text-text-tertiary">Resident portal</p>
            </div>
          </div>
        </header>

        {/* ── Page content ─────────────────────────────────────── */}
        <div className="lg:pl-[88px]">
          <main
            id="main"
            className="mx-auto max-w-[720px] px-4 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+1.5rem)] pt-4 sm:px-6 lg:pb-12 lg:pt-8"
          >
            {user.created_at && <ChangePasswordBanner createdAt={user.created_at} />}
            {children}
          </main>
        </div>

        {/* ── Tabs (bottom bar on phone, left rail on desktop) ─── */}
        <BottomNav foodEnabled={foodEnabled} tenantColor={tenantColor} />
      </div>
    </PropertyTheme>
  )
}
