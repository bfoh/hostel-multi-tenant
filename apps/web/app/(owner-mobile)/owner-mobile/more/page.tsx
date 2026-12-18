import { DeleteAccountLink } from '@/components/account/delete-account-link'
import { MobileGroup } from '@/components/owner-mobile/mobile-shell'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import {
  User, MessageCircle, Users, Wrench, Sparkles, LayoutDashboard, Settings,
} from 'lucide-react'
import { Avatar } from '@/components/ui/avatar'
import { ListRow } from '@/components/ui/list-row'
import { SignOutRow } from '@/components/owner-mobile/sign-out-row'
import { UnreadRowCount } from '@/components/owner-mobile/unread-store'

export const metadata: Metadata = { title: 'More · Owner' }
export const dynamic = 'force-dynamic'

export default async function OwnerMobileMorePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const h          = await headers()
  const tenantName = h.get('x-tenant-name') ?? 'My Property'
  const isHotel    = h.get('x-tenant-business-type') === 'hotel'
  const noun       = isHotel ? 'hotel' : 'hostel'

  // Name from the auth profile we already have; no extra query.
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>
  const metaName =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    [meta.first_name, meta.last_name].filter((x) => typeof x === 'string' && x).join(' ')
  const displayName = metaName || user.email || 'Owner'

  return (
    <div className="flex flex-col gap-6">
      <MobileGroup>
        <ListRow
          href="/my-account"
          leading={<Avatar name={displayName} size="lg" />}
          title={displayName}
          subtitle={metaName && user.email ? user.email : tenantName}
        />
      </MobileGroup>

      <MobileGroup title={`Your ${noun}`}>
        <ListRow href="/messages"     leading={<MessageCircle />} title="Messages"     subtitle="Guests, staff and announcements" meta={<UnreadRowCount />} />
        <ListRow href="/occupants"    leading={<Users />}         title="Occupants"    subtitle="Residents and applications" />
        <ListRow href="/maintenance"  leading={<Wrench />}        title="Maintenance"  subtitle={`Requests across the ${noun}`} />
        <ListRow href="/housekeeping" leading={<Sparkles />}      title="Housekeeping" subtitle="Room turnover and tasks" />
      </MobileGroup>

      <MobileGroup title="Account">
        <ListRow href="/my-account" leading={<User />}            title="My profile"     subtitle="Details and password" />
        <ListRow href="/settings"   leading={<Settings />}        title="Settings"       subtitle={`${isHotel ? 'Hotel' : 'Hostel'}, staff and integrations`} />
        <ListRow href="/dashboard"  leading={<LayoutDashboard />} title="Full dashboard" subtitle="Every tool, desktop layout" />
        <SignOutRow />
      </MobileGroup>

      {/* Required by the app stores; kept quiet and last, away from everyday rows */}
      <div className="-ml-3 -mt-2 [&>*]:mx-0">
        <DeleteAccountLink />
      </div>
    </div>
  )
}
