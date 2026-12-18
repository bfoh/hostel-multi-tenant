import type { Metadata } from 'next'
import { createAdminClient } from '@/lib/supabase/admin'
import { getOccupantSession } from '@/lib/auth/occupant-session'
import { getServerBusinessType } from '@/lib/auth/tenant'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { BedDouble, Pin, Wrench, MessageCircle, ChevronRight } from 'lucide-react'
import { StatusBadge, Badge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { ListRow } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/feedback'
import { formatDate } from '@/lib/format'
import { PortalSection, portalListCls, sectionLinkCls } from '@/components/occupant-portal/page-header'

export const metadata: Metadata = { title: 'Home · Resident Portal' }

const NOTICE_LABEL: Record<string, string> = {
  urgent: 'Urgent', payment: 'Payment', maintenance: 'Maintenance', event: 'Event', general: 'General',
}

export default async function OccupantPortalHome() {
  const session = await getOccupantSession()
  if (!session) redirect('/login')

  const { occupantId, tenantId, tenantColor: color, firstName, lastName } = session
  const admin = createAdminClient()

  const [{ data: occupant }, { data: bookingsRaw }, { data: noticesRaw }, isHotel] = await Promise.all([
    admin
      .from('occupants')
      .select('student_id, institution, programme')
      .eq('id', occupantId)
      .single(),

    admin
      .from('bookings')
      .select(`
        id, booking_ref, status, payment_status,
        check_in_date, check_out_date, final_amount, paid_amount,
        rooms(room_number, block, floor, room_categories(name))
      `)
      .eq('occupant_id', occupantId)
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .limit(10),

    admin
      .from('notices')
      .select('id, title, category, is_pinned, published_at')
      .eq('tenant_id', tenantId)
      .lte('published_at', new Date().toISOString())
      .or(`expires_at.is.null,expires_at.gte.${new Date().toISOString()}`)
      .order('is_pinned', { ascending: false })
      .order('published_at', { ascending: false })
      .limit(3),

    getServerBusinessType().then((t) => t === 'hotel'),
  ])

  const bookings = bookingsRaw ?? []
  const notices  = (noticesRaw  ?? []) as any[]

  const active   = bookings.find(b => b.status === 'checked_in')
  const upcoming = bookings.find(b => b.status === 'confirmed')
  const featured = active ?? upcoming ?? bookings[0] ?? null

  const room     = featured ? (Array.isArray(featured.rooms) ? featured.rooms[0] : featured.rooms) as any : null
  const category = room?.room_categories ? (Array.isArray(room.room_categories) ? room.room_categories[0] : room.room_categories) as any : null
  const balance  = featured ? featured.final_amount - featured.paid_amount : 0
  const paidPct  = featured && featured.final_amount > 0 ? Math.min(100, Math.round((featured.paid_amount / featured.final_amount) * 100)) : 0
  const idLine   = [!isHotel && occupant?.student_id ? `Student ID ${occupant.student_id}` : null, !isHotel ? occupant?.institution : null].filter(Boolean).join(' · ')
  // Money owed on other (not cancelled) bookings, from the rows already loaded.
  const otherDue = bookings
    .filter(b => b.id !== featured?.id && b.status !== 'cancelled')
    .reduce((sum, b) => sum + Math.max(0, b.final_amount - b.paid_amount), 0)
  // The other booking that owes the most, named on Home so the guest knows
  // which stay the money is for. Amber until its stay has started.
  const otherOwing = bookings
    .filter(b => b.id !== featured?.id && b.status !== 'cancelled' && b.final_amount - b.paid_amount > 0)
    .sort((a, b) => String(a.check_in_date ?? '').localeCompare(String(b.check_in_date ?? '')))
  const nextOwing  = otherOwing[0] ?? null
  const nextRoom   = nextOwing ? (Array.isArray(nextOwing.rooms) ? nextOwing.rooms[0] : nextOwing.rooms) as any : null
  const todayIso   = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Accra' })
  const otherLate  = otherOwing.some(b => b.check_in_date && String(b.check_in_date).slice(0, 10) <= todayIso)
  const stayLabel = active ? 'Current stay' : upcoming ? 'Upcoming stay' : 'Latest booking'
  void color

  return (
    <div className="space-y-6 [&_p]:[text-wrap:pretty]">
      {/* ── Greeting ─────────────────────────────────────────── */}
      <header className="pt-1">
        <p className="text-sm text-text-secondary">Welcome back</p>
        <h1 className="mt-0.5 truncate font-sans text-[26px] font-semibold leading-8 tracking-[-0.015em] text-text-primary">
          {firstName}{lastName ? ` ${lastName}` : ''}
        </h1>
        {idLine && <p className="mt-1 text-[13px] text-text-tertiary">{idLine}</p>}
      </header>

      {/* ── Stay ─────────────────────────────────────────────── */}
      {featured ? (
        <section aria-labelledby="stay-h" className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
          <div className="flex items-center justify-between gap-3 px-4 pt-4">
            <h2 id="stay-h" className="font-sans text-[13px] font-semibold text-text-secondary">{stayLabel}</h2>
            <StatusBadge status={featured.status} />
          </div>

          <div className="px-4 pb-5 pt-2">
            <p className="text-[28px] font-semibold leading-9 tracking-[-0.02em] text-text-primary">
              Room {room?.room_number ?? '—'}
              {room?.block && !String(room?.room_number ?? '').startsWith(room.block) && <span className="ml-2 text-base font-normal text-text-tertiary">Block {room.block}</span>}
            </p>
            <p className="mt-0.5 text-sm text-text-secondary">
              {[category?.name, featured.booking_ref].filter(Boolean).join(' · ')}
            </p>

            <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-border-muted pt-4">
              <div>
                <dt className="text-[13px] text-text-tertiary">Check-in</dt>
                <dd className="mt-0.5 text-[15px] font-medium text-text-primary">{formatDate(featured.check_in_date)}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-text-tertiary">Check-out</dt>
                <dd className="mt-0.5 text-[15px] font-medium text-text-primary">
                  {featured.check_out_date ? formatDate(featured.check_out_date) : 'Open-ended'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Money */}
          <div className="border-t border-border-muted bg-surface-raised px-4 py-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[13px] text-text-secondary">{balance > 0 ? 'Balance to pay' : 'Fees'}</p>
              <p className="text-[13px] text-text-tertiary">
                {balance > 0
                  ? <><Money value={featured.paid_amount} /> of <Money value={featured.final_amount} /> paid</>
                  : <><Money value={featured.final_amount} /> total</>}
              </p>
            </div>
            {balance > 0 ? (
              <p className="mt-1 text-[26px] font-semibold leading-8 tracking-[-0.015em] text-text-primary"><Money value={balance} /></p>
            ) : (
              <p className="mt-1 text-[17px] font-semibold text-success">Paid in full</p>
            )}
            <div
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-border"
              role="progressbar"
              aria-label="Share of fees paid"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={paidPct}
            >
              <div className={balance > 0 ? 'h-full rounded-full bg-prop' : 'h-full rounded-full bg-success'} style={{ width: `${paidPct}%` }} />
            </div>
            {balance > 0 && (
              <Link href="/occupant-portal/payments" className="prop-btn prop-ring mt-4 w-full">
                <span>Pay <Money value={balance} /></span>
              </Link>
            )}
          </div>
          {otherDue > 0 && (
            <Link
              href="/occupant-portal/payments"
              className="flex min-h-14 items-center gap-3 border-t border-border-muted px-4 py-3 text-sm transition-colors hover:bg-surface-raised"
            >
              <span className="min-w-0 flex-1 leading-5 text-text-secondary [text-wrap:pretty]">
                <span className={otherLate ? 'font-semibold text-danger' : 'font-semibold text-warning'}><Money value={otherDue} /></span>
                {otherOwing.length > 1
                  ? ` left to pay on ${otherOwing.length} other bookings`
                  : otherLate ? ' overdue' : ' left to pay for your next stay'}
                {nextOwing && otherOwing.length === 1 && (
                  <span className="block text-[13px] text-text-tertiary">
                    Room {nextRoom?.room_number ?? '—'} · from {formatDate(nextOwing.check_in_date)}
                  </span>
                )}
              </span>
              <span className="shrink-0 font-medium text-prop-text">Pay</span>
              <ChevronRight className="size-4 shrink-0 text-text-placeholder" aria-hidden="true" />
            </Link>
          )}
        </section>
      ) : (
        <section className="rounded-xl border border-border bg-surface">
          <EmptyState
            icon={<BedDouble />}
            title="No booking yet"
            description="When the property books you a room, your stay and fees will show here."
            action={
              <Link href="/occupant-portal/messages" className="prop-btn prop-btn-sm prop-ring">
                Message the property
              </Link>
            }
          />
        </section>
      )}

      {/* ── Notices ──────────────────────────────────────────── */}
      {notices.length > 0 && (
        <PortalSection
          title="Latest notices"
          action={<Link href="/occupant-portal/notices" className={sectionLinkCls}>See all</Link>}
        >
          <ul role="list" className={portalListCls}>
            {notices.map((n) => (
              <li key={n.id}>
                <Link
                  href="/occupant-portal/notices"
                  className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken focus-visible:outline-offset-[-2px]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[15px] font-medium leading-5 text-text-primary">{n.title}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] leading-[18px] text-text-tertiary">
                      {n.category === 'urgent'
                        ? <Badge variant="danger">Urgent</Badge>
                        : <span>{NOTICE_LABEL[n.category] ?? 'General'}</span>}
                      <span aria-hidden="true">·</span>
                      <span>{formatDate(n.published_at)}</span>
                      {n.is_pinned && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-prop-text"><Pin className="size-3.5" aria-hidden="true" />Pinned</span>
                        </>
                      )}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-text-placeholder" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </PortalSection>
      )}

      {/* ── Help ─────────────────────────────────────────────── */}
      <PortalSection title="Need something?">
        <ul role="list" className={portalListCls}>
          <ListRow href="/occupant-portal/maintenance/new" leading={<Wrench />} title="Report a problem" subtitle="Broken, leaking or not working" />
          <ListRow href="/occupant-portal/messages" leading={<MessageCircle />} title="Message the property" subtitle="Questions, requests and updates" />
        </ul>
      </PortalSection>
    </div>
  )
}
