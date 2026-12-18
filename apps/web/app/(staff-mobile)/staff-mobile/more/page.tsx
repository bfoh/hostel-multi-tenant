import { DeleteAccountLink } from '@/components/account/delete-account-link'
import { MobileGroup } from '@/components/owner-mobile/mobile-shell'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  LayoutDashboard, Wallet, BarChart3, Users, Settings, UserRound,
} from 'lucide-react'
import { Avatar } from '@/components/ui/avatar'
import { ListRow } from '@/components/ui/list-row'
import { SignOutRow } from '@/components/owner-mobile/sign-out-row'

export const metadata: Metadata = { title: 'More · Staff' }
export const dynamic = 'force-dynamic'

/**
 * Role-gated link-outs to desktop-only sections of the admin app. Mobile
 * gets dedicated tabs for the day-to-day (Today/Bookings/Tasks/Messages);
 * everything else stays reachable here by direct in-webview navigation
 * rather than being rebuilt as a native-feeling screen — see the mobile
 * parity plan's stated interpretation of "full feature parity".
 */
const LINKS: Array<{ href: string; label: string; icon: any; roles: string[] }> = [
  { href: '/my-account',     label: 'My profile and password', icon: UserRound, roles: ['owner', 'manager', 'receptionist', 'housekeeper', 'accountant', 'security'] },
  { href: '/dashboard',      label: 'Full dashboard',    icon: LayoutDashboard, roles: ['owner', 'manager', 'receptionist', 'housekeeper', 'accountant', 'security'] },
  { href: '/accounting',     label: 'Accounting',        icon: Wallet,          roles: ['owner', 'manager', 'accountant'] },
  { href: '/reports',        label: 'Reports',           icon: BarChart3,       roles: ['owner', 'manager', 'accountant'] },
  { href: '/staff',          label: 'Staff',             icon: Users,           roles: ['owner', 'manager'] },
  { href: '/settings',       label: 'Settings',          icon: Settings,        roles: ['owner', 'manager'] },
]

export default async function StaffMobileMorePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const h          = await headers()
  const tenantId   = h.get('x-tenant-id')
  const tenantRole = h.get('x-tenant-role') ?? ''
  const tenantName = h.get('x-tenant-name') ?? 'My Property'
  const nounSingular = h.get('x-tenant-business-type') === 'hotel' ? 'Hotel' : 'Hostel'
  if (!tenantId) redirect('/login')

  const admin = createAdminClient() as any
  const { data: staffProfile } = await admin
    .from('staff_profiles')
    .select('first_name, last_name, job_title, department, phone, employee_id')
    .eq('tenant_id', tenantId)
    .eq('user_id', user.id)
    .maybeSingle()

  const visibleLinks = LINKS.filter((l) => l.roles.includes(tenantRole))

  const fullName = staffProfile
    ? [staffProfile.first_name, staffProfile.last_name].filter(Boolean).join(' ')
    : ''
  const displayName = fullName || user.email || 'Staff member'
  const roleLabel = tenantRole ? tenantRole.replace(/_/g, ' ') : 'staff'

  const details = staffProfile
    ? [
        { label: 'Employee ID', value: staffProfile.employee_id },
        { label: 'Department',  value: staffProfile.department, capitalize: true },
        { label: 'Phone',       value: staffProfile.phone },
        { label: 'Email',       value: user.email },
        { label: nounSingular,  value: tenantName },
      ].filter((r) => r.value)
    : []

  return (
    <div className="flex flex-col gap-6">
      <MobileGroup>
        <ListRow
          leading={<Avatar name={displayName} size="lg" />}
          title={displayName}
          subtitle={<span className="capitalize">{staffProfile?.job_title || roleLabel}</span>}
        />
      </MobileGroup>

      {details.length > 0 && (
        <MobileGroup title="Employment details">
          {details.map((row) => (
            <li key={row.label} className="flex min-h-12 items-center justify-between gap-4 px-4 py-2.5">
              <span className="shrink-0 text-sm text-text-secondary">{row.label}</span>
              <span className={`min-w-0 break-words text-right text-[15px] text-text-primary ${row.capitalize ? 'capitalize' : ''}`}>
                {row.value}
              </span>
            </li>
          ))}
        </MobileGroup>
      )}

      <MobileGroup title="More tools">
        {visibleLinks.map((l) => (
          <ListRow key={l.href} href={l.href} leading={<l.icon />} title={l.label} />
        ))}
        <SignOutRow />
      </MobileGroup>

      {/* Required by the app stores; kept quiet and last */}
      <div className="-ml-3 -mt-2 [&>*]:mx-0">
        <DeleteAccountLink />
      </div>
    </div>
  )
}
