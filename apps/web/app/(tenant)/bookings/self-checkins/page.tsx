import type { Metadata } from 'next'
import Link from 'next/link'
import { Inbox, IdCard } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Money } from '@/components/ui/money'
import { EmptyState } from '@/components/ui/feedback'
import { formatDateRange, formatDateTime, formatRelative } from '@/lib/format'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { SelfCheckinConfirmPanel } from '@/components/bookings/self-checkin-confirm-panel'

export const metadata: Metadata = { title: 'Self check-ins' }
export const dynamic = 'force-dynamic'

type PendingRow = {
  id: string
  booking_ref: string
  payment_status: string
  total_amount: number
  check_in_date: string
  check_out_date: string
  self_checkin_submitted_at: string
  ghana_card_front_doc_id: string | null
  ghana_card_back_doc_id: string | null
  occupant: {
    id: string
    first_name: string
    last_name: string
    phone: string
    email: string | null
    institution: string | null
    student_id: string | null
  } | null
  room: {
    id: string
    room_number: string
    category: { name: string } | null
  } | null
  front_url: string | null
  back_url: string | null
}

const FIRST_PAGE = 20

export default async function SelfCheckinsPage() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return null

  const admin = await createTenantAdminClientFromHeaders()

  const { data: rawBookings } = await admin
    .from('bookings')
    .select(`
      id, booking_ref, payment_status, total_amount, check_in_date, check_out_date,
      self_checkin_submitted_at, ghana_card_front_doc_id, ghana_card_back_doc_id,
      occupant:occupants(id, first_name, last_name, phone, email, institution, student_id),
      room:rooms(id, room_number, category:room_categories(name))
    `)
    .eq('tenant_id', tenantId)
    .not('self_checkin_submitted_at', 'is', null)
    .is('self_checkin_confirmed_at', null)
    .order('self_checkin_submitted_at', { ascending: false })

  // Fetch document URLs in bulk
  const docIds = Array.from(new Set(
    (rawBookings ?? [])
      .flatMap((b: any) => [b.ghana_card_front_doc_id, b.ghana_card_back_doc_id])
      .filter((v: unknown): v is string => typeof v === 'string'),
  ))

  const docUrlMap = new Map<string, string>()
  if (docIds.length) {
    const { data: docs } = await (admin.from('occupant_documents') as any)
      .select('id, file_url')
      .in('id', docIds)
    for (const d of (docs ?? []) as { id: string; file_url: string }[]) {
      docUrlMap.set(d.id, d.file_url)
    }
  }

  const bookings: PendingRow[] = ((rawBookings ?? []) as any[]).map((b) => {
    const occupant = Array.isArray(b.occupant) ? b.occupant[0] : b.occupant
    const room     = Array.isArray(b.room)     ? b.room[0]     : b.room
    const category = room?.category
      ? Array.isArray(room.category) ? room.category[0] : room.category
      : null
    return {
      id: b.id,
      booking_ref: b.booking_ref,
      payment_status: b.payment_status,
      total_amount: b.total_amount,
      check_in_date: b.check_in_date,
      check_out_date: b.check_out_date,
      self_checkin_submitted_at: b.self_checkin_submitted_at,
      ghana_card_front_doc_id: b.ghana_card_front_doc_id,
      ghana_card_back_doc_id: b.ghana_card_back_doc_id,
      occupant: occupant ? {
        id: occupant.id,
        first_name: occupant.first_name,
        last_name: occupant.last_name,
        phone: occupant.phone,
        email: occupant.email,
        institution: occupant.institution,
        student_id: occupant.student_id,
      } : null,
      room: room ? {
        id: room.id,
        room_number: room.room_number,
        category: category ? { name: category.name } : null,
      } : null,
      front_url: b.ghana_card_front_doc_id ? docUrlMap.get(b.ghana_card_front_doc_id) ?? null : null,
      back_url:  b.ghana_card_back_doc_id  ? docUrlMap.get(b.ghana_card_back_doc_id)  ?? null : null,
    }
  })

  const count = bookings.length

  return (
    <div>
      <PageHeader
        title="Self check-ins"
        breadcrumbs={[{ label: 'Bookings', href: '/bookings' }, { label: 'Self check-ins' }]}
        meta={count > 0 ? <Badge variant="warning">{count} waiting</Badge> : undefined}
        description="Guests who checked themselves in online. Check each Ghana Card against the guest, then confirm or reject."
      />

      {count === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<Inbox />}
            title="No self check-ins waiting"
            description="When a guest checks in online, their details and Ghana Card show here for you to confirm."
            action={
              <Button asChild variant="secondary">
                <Link href="/bookings">Back to bookings</Link>
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
        <ul role="list" className="flex flex-col gap-4">
          {bookings.slice(0, FIRST_PAGE).map((b) => renderCard(b))}
        </ul>
        {bookings.length > FIRST_PAGE && (
          <details className="[&[open]>summary]:hidden">
            <summary className="flex h-11 cursor-pointer list-none items-center justify-center rounded-md border border-border-strong bg-surface text-sm font-medium text-text-primary transition-colors duration-fast hover:bg-surface-raised [&::-webkit-details-marker]:hidden">
              Show {bookings.length - FIRST_PAGE} more
            </summary>
            <ul role="list" className="flex flex-col gap-4">
              {bookings.slice(FIRST_PAGE).map((b) => renderCard(b))}
            </ul>
          </details>
        )}
        </div>
      )}
    </div>
  )

  function renderCard(b: PendingRow) {
            const name = b.occupant ? `${b.occupant.first_name} ${b.occupant.last_name}` : 'Unknown guest'
            const contact = [b.occupant?.phone, b.occupant?.institution, b.occupant?.student_id].filter(Boolean).join(' · ')
            return (
              <li key={b.id}>
                <article aria-label={`${name}, ${b.booking_ref}`} className="overflow-hidden rounded-lg border border-border bg-surface">
                  <div className="flex flex-col gap-5 p-4 sm:p-5 lg:flex-row">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start gap-3">
                        <Avatar name={name} size="lg" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <h2 className="break-words text-base font-semibold text-text-primary">{name}</h2>
                            <StatusBadge status={b.payment_status} domain="payment" />
                          </div>
                          <p className="mt-0.5 break-words text-[13px] text-text-tertiary">
                            <Link href={`/bookings/${b.id}`} className="font-mono hover:text-text-primary hover:underline underline-offset-4">
                              {b.booking_ref}
                            </Link>
                            {contact ? ` · ${contact}` : ''}
                          </p>
                        </div>
                      </div>

                      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4 sm:gap-x-6">
                        <div>
                          <dt className="text-[13px] text-text-tertiary">Room</dt>
                          <dd className="mt-0.5 font-medium text-text-primary">
                            {b.room?.room_number ?? '—'}
                            {b.room?.category && <span className="block truncate text-[13px] font-normal text-text-secondary">{b.room.category.name}</span>}
                          </dd>
                        </div>
                        {/* Full width first on phone so the date range never clips. */}
                        <div className="order-first col-span-2 sm:order-none sm:col-span-1">
                          <dt className="text-[13px] text-text-tertiary">Stay</dt>
                          <dd className="num mt-0.5 font-medium text-text-primary">{formatDateRange(b.check_in_date, b.check_out_date)}</dd>
                        </div>
                        <div>
                          <dt className="text-[13px] text-text-tertiary">Total</dt>
                          <dd className="mt-0.5 font-medium text-text-primary"><Money value={b.total_amount} /></dd>
                        </div>
                        <div>
                          <dt className="text-[13px] text-text-tertiary">Submitted</dt>
                          <dd className="mt-0.5 font-medium text-text-primary" title={formatDateTime(b.self_checkin_submitted_at)}>
                            {formatRelative(b.self_checkin_submitted_at)}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="shrink-0 lg:w-[296px]">
                      <p className="mb-2 text-[13px] font-medium text-text-secondary">Ghana Card</p>
                      <div className="grid grid-cols-2 gap-2">
                        {([['Front', b.front_url], ['Back', b.back_url]] as const).map(([side, url]) =>
                          url ? (
                            <a
                              key={side}
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="group block rounded-md focus-visible:outline-offset-2"
                              aria-label={`Open Ghana Card ${side.toLowerCase()} in a new tab`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={url}
                                alt={`Ghana Card ${side.toLowerCase()}`}
                                loading="lazy"
                                className="aspect-[8/5] w-full rounded-md border border-border object-cover transition-opacity duration-fast group-hover:opacity-90"
                              />
                              <span className="mt-1 block text-center text-xs text-text-tertiary">{side}</span>
                            </a>
                          ) : (
                            <div key={side}>
                              <div className="flex aspect-[8/5] w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border-strong bg-surface-raised text-text-tertiary">
                                <IdCard className="size-5" aria-hidden="true" />
                                <span className="text-xs">Not uploaded</span>
                              </div>
                              <span className="mt-1 block text-center text-xs text-text-tertiary">{side}</span>
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="border-t border-border-muted bg-surface-raised px-4 py-3 sm:px-5">
                    <SelfCheckinConfirmPanel
                      bookingId={b.id}
                      bookingRef={b.booking_ref}
                      missingId={[...(b.front_url ? [] : ['front' as const]), ...(b.back_url ? [] : ['back' as const])]}
                    />
                  </div>
                </article>
              </li>
            )
  }
}
