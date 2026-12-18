import { DeleteAccountLink } from '@/components/account/delete-account-link'
import type { Metadata } from 'next'
import Link from 'next/link'
import { createAdminClient } from '@/lib/supabase/admin'
import { getOccupantSession } from '@/lib/auth/occupant-session'
import { redirect } from 'next/navigation'
import { LogOut, ChevronRight } from 'lucide-react'
import { ProfileForm } from '@/components/occupant-portal/profile-form'
import { SettingsActions } from '@/components/occupant-portal/settings-actions'
import { PortalSection, portalListCls } from '@/components/occupant-portal/page-header'
import { getServerBusinessType } from '@/lib/auth/tenant'
import { StatusBadge } from '@/components/ui/badge'
import { formatDate, formatDateRange } from '@/lib/format'

export const metadata: Metadata = { title: 'Profile · My Portal' }

export default async function ProfilePage() {
  const session = await getOccupantSession()
  if (!session) redirect('/occupant-portal')

  const { userId, occupantId, tenantId, tenantColor: color } = session
  const admin = createAdminClient()

  const [{ data: occupant }, { data: tenant }, { data: bookingsRaw }, isHotel] = await Promise.all([
    admin
      .from('occupants')
      .select('id, first_name, last_name, phone, email, student_id, institution, programme, created_at')
      .eq('id', occupantId)
      .single(),
    admin
      .from('tenants')
      .select('name, contact_phone, contact_email')
      .eq('id', tenantId)
      .single(),
    admin
      .from('bookings')
      .select('id, booking_ref, status, check_in_date, check_out_date, rooms(room_number, block)')
      .eq('occupant_id', occupantId)
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .limit(5),
    getServerBusinessType().then((t) => t === 'hotel'),
  ])

  if (!occupant) redirect('/occupant-portal')

  const bookings = bookingsRaw ?? []

  const initials = `${occupant.first_name?.[0] ?? ''}${occupant.last_name?.[0] ?? ''}`.toUpperCase()

  return (
    <div className="space-y-6">
      {/* ── Identity ─────────────────────────────────────────── */}
      <header className="flex items-center gap-4 pt-1">
        <span aria-hidden="true" className="flex size-16 shrink-0 items-center justify-center rounded-full bg-prop-soft text-xl font-semibold text-prop-text">
          {initials}
        </span>
        <div className="min-w-0">
          <h1 className="truncate font-sans text-[22px] font-semibold leading-7 tracking-[-0.01em] text-text-primary">
            {occupant.first_name} {occupant.last_name}
          </h1>
          <p className="truncate text-sm text-text-secondary">{occupant.email}</p>
          <p className="mt-0.5 text-[13px] text-text-tertiary">
            {!isHotel && occupant.student_id ? `${occupant.student_id} · ` : ''}Resident since {formatDate(occupant.created_at, 'month')}
          </p>
        </div>
      </header>

      <ProfileForm
        initial={{
          first_name:  occupant.first_name,
          last_name:   occupant.last_name,
          phone:       occupant.phone,
          institution: occupant.institution ?? null,
          programme:   occupant.programme ?? null,
          student_id:  occupant.student_id ?? null,
        }}
        color={color}
        isHotel={isHotel}
      />

      {/* ── Stays ────────────────────────────────────────────── */}
      {bookings.length > 0 && (
        <PortalSection title="Your stays">
          <ul role="list" className={portalListCls}>
            {bookings.map(b => {
              const room = (Array.isArray(b.rooms) ? b.rooms[0] : b.rooms) as any
              const when = b.check_in_date
                ? (b.check_out_date ? formatDateRange(b.check_in_date, b.check_out_date) : `From ${formatDate(b.check_in_date)}`)
                : null
              return (
                <li key={b.id}>
                  <Link
                    href={`/occupant-portal/invoices/${b.id}`}
                    className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken focus-visible:outline-offset-[-2px]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-3">
                        <span className="min-w-0 text-[15px] font-medium leading-5 text-text-primary">
                          Room {room?.room_number ?? '—'}{room?.block && !String(room?.room_number ?? '').startsWith(room.block) ? ` · Block ${room.block}` : ''}
                        </span>
                        <StatusBadge status={b.status} className="shrink-0" />
                      </span>
                      <span className="mt-0.5 block text-[13px] leading-[18px] text-text-tertiary">
                        {[when, b.booking_ref].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-text-placeholder" aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </PortalSection>
      )}

      <SettingsActions
        color={color}
        supportPhone={tenant?.contact_phone ?? null}
        supportEmail={tenant?.contact_email ?? null}
        hostelName={tenant?.name ?? 'the property'}
      />

      {/* ── Account ──────────────────────────────────────────── */}
      {/* Light footer actions: sign out, and the rarely used delete. */}
      <section aria-label="Account" className="flex items-center justify-between gap-3 border-t border-border pt-3">
        <form action="/api/auth/signout" method="POST">
          <button
            type="submit"
            className="prop-ring -ml-3 flex min-h-11 items-center gap-2 rounded-md px-3 text-[15px] font-medium text-text-primary transition-colors duration-fast hover:bg-surface-sunken"
          >
            <LogOut className="size-5 text-text-secondary" aria-hidden="true" />
            Sign out
          </button>
        </form>
        <div className="-mr-3 [&>*]:mx-0">
          <DeleteAccountLink />
        </div>
      </section>

      <p className="pb-2 text-center text-xs text-text-tertiary">Powered by Beddilo</p>
    </div>
  )
}
