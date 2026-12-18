import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { CalendarPlus, Pencil } from 'lucide-react'

import { getOccupantById } from '@/lib/data/occupants'
import { formatDate, formatDateRange } from '@/lib/format'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Money } from '@/components/ui/money'
import { Alert } from '@/components/ui/alert'
import { DescriptionList, type DescriptionItem } from '@/components/ui/description-list'
import { EmptyState } from '@/components/ui/empty-state'
import { DocumentsCard } from '@/components/occupants/documents-card'
import { SendCredentialsButton } from '@/components/occupants/send-credentials-button'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { getServerBusinessType } from '@/lib/auth/tenant'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const o = await getOccupantById(id)
  return { title: o ? `${o.first_name} ${o.last_name}` : 'Occupant not found' }
}

const TYPE_LABEL: Record<string, string> = { student: 'Student', professional: 'Working professional', guest: 'Guest', staff: 'Staff' }
const ID_LABEL: Record<string, string> = { ghana_card: 'Ghana Card', passport: 'Passport', voters_id: 'Voter’s ID', nhis: 'NHIS card' }
const cap = (v: string) => v.charAt(0).toUpperCase() + v.slice(1).replace(/_/g, ' ')

export default async function OccupantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [occupant, isHotel] = await Promise.all([
    getOccupantById(id),
    getServerBusinessType().then((t) => t === 'hotel'),
  ])

  if (!occupant) notFound()

  const supabase = await createTenantAdminClientFromHeaders()
  const { data: documents } = await supabase
    .from('occupant_documents')
    .select('*')
    .eq('occupant_id', id)
    .order('created_at', { ascending: false })

  const { data: blacklistEntriesRaw } = await supabase
    .from('occupant_blacklist')
    .select('id, reason, severity, expires_at, created_at')
    .eq('occupant_id', id)
    .eq('is_active', true)
    .order('created_at', { ascending: false })
  const blacklistEntries = (blacklistEntriesRaw ?? []) as any[]

  const bookings = Array.isArray(occupant.bookings) ? occupant.bookings : []
  const activeBooking = bookings.find((b) => b.status === 'checked_in')

  const o = occupant as typeof occupant & { id_verified?: boolean; user_id?: string | null }
  const name = [occupant.first_name, occupant.other_names, occupant.last_name].filter(Boolean).join(' ')
  const currentRoom = (() => {
    const b = activeBooking ?? bookings.find((x) => ['confirmed', 'pending_payment'].includes(x.status))
    const room = b ? (Array.isArray(b.room) ? b.room[0] : b.room) : null
    return room ? `Room ${room.room_number}` : null
  })()
  const ec = (typeof occupant.emergency_contact === 'object' && occupant.emergency_contact !== null
    ? occupant.emergency_contact
    : null) as Record<string, string> | null
  const outstanding = bookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((sum, b) => sum + Math.max(0, Number(b.final_amount ?? 0) - Number(b.paid_amount ?? 0)), 0)
  const ban = blacklistEntries[0]

  const contact: DescriptionItem[] = [
    { label: 'Phone', value: occupant.phone ? <a href={`tel:${occupant.phone}`} className="num text-brand-text hover:underline underline-offset-4">{occupant.phone}</a> : '—' },
    ...(occupant.alternate_phone ? [{ label: 'Other phone', value: <a href={`tel:${occupant.alternate_phone}`} className="num text-brand-text hover:underline underline-offset-4">{occupant.alternate_phone}</a> }] : []),
    { label: 'Email', value: occupant.email ? <a href={`mailto:${occupant.email}`} className="break-all text-brand-text hover:underline underline-offset-4">{occupant.email}</a> : '—' },
    ...(occupant.home_address ? [{ label: 'Home', value: occupant.home_address }] : []),
    ...(occupant.region_of_origin ? [{ label: 'Region', value: occupant.region_of_origin }] : []),
  ]
  const personal: DescriptionItem[] = [
    { label: 'Type', value: TYPE_LABEL[occupant.type] ?? cap(occupant.type ?? '—') },
    ...(occupant.gender ? [{ label: 'Gender', value: occupant.gender === 'prefer_not_to_say' ? 'Prefers not to say' : cap(occupant.gender) }] : []),
    ...(occupant.date_of_birth ? [{ label: 'Date of birth', value: formatDate(occupant.date_of_birth) }] : []),
    { label: 'ID', value: occupant.national_id_type
        ? <span>{ID_LABEL[occupant.national_id_type] ?? cap(occupant.national_id_type)}{occupant.national_id_number && <span className="ref-number block text-[13px] text-text-tertiary">{occupant.national_id_number}</span>}</span>
        : 'Not recorded' },
    { label: 'ID check', value: o.id_verified
        ? <StatusBadge status="verified" label="Verified" />
        : <Link href="/occupants/id-verification" className="text-brand-text hover:underline underline-offset-4">Not verified</Link> },
    { label: 'Guest portal', value: o.user_id ? <StatusBadge status="active" label="Active" /> : <span className="text-text-tertiary">Not set up</span> },
  ]
  const academic: DescriptionItem[] = [
    ...(occupant.institution ? [{ label: 'Institution', value: occupant.institution }] : []),
    ...(occupant.student_id ? [{ label: 'Student ID', value: <span className="num">{occupant.student_id}</span> }] : []),
    ...(occupant.programme ? [{ label: 'Programme', value: occupant.programme }] : []),
    ...(occupant.year_of_study ? [{ label: 'Year', value: `Year ${occupant.year_of_study}` }] : []),
    ...(occupant.semester ? [{ label: 'Semester', value: occupant.semester === 'summer' ? 'Summer' : `${cap(occupant.semester)} semester` }] : []),
  ]

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Occupants', href: '/occupants' }, { label: name }]}
        title={
          <span className="flex items-center gap-3">
            <Avatar name={name} src={occupant.photo_url ?? undefined} size="lg" />
            <span className="min-w-0">{name}</span>
          </span>
        }
        meta={<StatusBadge status={occupant.status} size="md" />}
        description={[currentRoom ?? 'No current room', !isHotel ? occupant.institution : null, `Added ${formatDate(occupant.created_at)}`].filter(Boolean).join(' · ')}
        actions={
          <>
            <Button variant="secondary" asChild leadingIcon={<Pencil />}>
              <Link href={`/occupants/${id}/edit`}>Edit</Link>
            </Button>
            <Button asChild leadingIcon={<CalendarPlus />}>
              <Link href={`/bookings/new?occupant=${id}`}>New booking</Link>
            </Button>
            <SendCredentialsButton occupantId={id} hasEmail={!!occupant.email} hasAccount={!!o.user_id} />
          </>
        }
        mobileActions={
          <>
            <Button asChild leadingIcon={<CalendarPlus />} className="flex-1">
              <Link href={`/bookings/new?occupant=${id}`}>New booking</Link>
            </Button>
            <SendCredentialsButton occupantId={id} hasEmail={!!occupant.email} hasAccount={!!o.user_id} includeEdit />
          </>
        }
      />

      {ban && (
        <Alert
          className="mb-6"
          tone={ban.severity === 'banned' ? 'danger' : 'warning'}
          title={ban.severity === 'banned' ? 'Banned from booking' : 'Flagged with a warning'}
          action={<Button asChild variant="secondary" size="sm"><Link href="/security/blacklist">Manage</Link></Button>}
        >
          {ban.reason}
          {ban.expires_at && <span className="block text-[13px] text-text-tertiary">Until {formatDate(ban.expires_at)}</span>}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-2 lg:row-start-1">
          <Card>
            <CardHeader><CardTitle>Contact</CardTitle></CardHeader>
            <CardContent><DescriptionList items={contact} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Personal</CardTitle></CardHeader>
            <CardContent><DescriptionList items={personal} /></CardContent>
          </Card>
          {!isHotel && academic.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Studies</CardTitle></CardHeader>
              <CardContent><DescriptionList items={academic} /></CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>Emergency contact</CardTitle></CardHeader>
            <CardContent>
              {ec && (ec.name || ec.phone) ? (
                <DescriptionList
                  items={[
                    { label: 'Name', value: ec.name || '—' },
                    ...(ec.relationship ? [{ label: 'Relationship', value: ec.relationship }] : []),
                    { label: 'Phone', value: ec.phone ? <a href={`tel:${ec.phone}`} className="num text-brand-text hover:underline underline-offset-4">{ec.phone}</a> : '—' },
                  ]}
                />
              ) : (
                <p className="text-sm text-text-tertiary">None recorded. <Link href={`/occupants/${id}/edit`} className="text-brand-text hover:underline underline-offset-4">Add one</Link></p>
              )}
            </CardContent>
          </Card>
          {occupant.notes && (
            <Card>
              <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
              <CardContent><p className="whitespace-pre-line text-sm text-text-secondary">{occupant.notes}</p></CardContent>
            </Card>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-1">
          <Card>
            <CardHeader>
              <CardTitle>Bookings</CardTitle>
              {bookings.length > 0 && (
                <CardDescription>
                  {bookings.length} {bookings.length === 1 ? 'stay' : 'stays'}
                  {outstanding > 0 ? <> · <Money value={outstanding} /> still to pay</> : ' · nothing owed'}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent flush={bookings.length > 0} className={bookings.length ? 'pb-1' : undefined}>
              {bookings.length === 0 ? (
                <EmptyState
                  size="sm"
                  icon={<CalendarPlus />}
                  title="No bookings yet"
                  description={`Book ${occupant.first_name} into a room and the stay shows here.`}
                  action={<Button asChild variant="secondary"><Link href={`/bookings/new?occupant=${id}`}>New booking</Link></Button>}
                />
              ) : (
                <ul role="list" className="divide-y divide-border-muted border-t border-border-muted">
                  {bookings.map((b) => {
                    const room = Array.isArray(b.room) ? b.room[0] : b.room
                    const category = room?.category
                      ? Array.isArray(room.category) ? room.category[0] : room.category
                      : null
                    const balance = Math.max(0, Number(b.final_amount ?? 0) - Number(b.paid_amount ?? 0))
                    return (
                      <li key={b.id}>
                        <Link
                          href={`/bookings/${b.id}`}
                          className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-fast hover:bg-surface-raised sm:px-5"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="truncate text-sm font-medium text-text-primary">
                                {room ? `Room ${room.room_number}` : 'No room'}
                                {category ? <span className="font-normal text-text-secondary"> · {category.name}</span> : null}
                              </span>
                              <StatusBadge status={b.status} />
                            </span>
                            <span className="mt-0.5 block text-[13px] text-text-tertiary">
                              <span className="ref-number">{b.booking_ref}</span> · {formatDateRange(b.check_in_date, b.check_out_date)}
                            </span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-0.5 text-right">
                            <Money value={b.final_amount} className="text-sm font-medium text-text-primary" />
                            {b.status === 'cancelled' ? null : balance > 0
                              ? <span className="text-[13px] text-warning"><Money value={balance} /> due</span>
                              : <span className="text-[13px] text-text-tertiary">Paid</span>}
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <DocumentsCard occupantId={id} initialDocs={(documents ?? []) as any[]} />
        </div>
      </div>
    </>
  )
}
