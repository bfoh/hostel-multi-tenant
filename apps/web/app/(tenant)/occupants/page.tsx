import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus, Users, Upload, ShieldCheck, MoreHorizontal } from 'lucide-react'

import { getOccupantsPage } from '@/lib/data/occupants'
import { OccupantsTable, type OccupantRow } from '@/components/occupants/occupants-table'
import { getServerBusinessType } from '@/lib/auth/tenant'
import { ListPagination } from '@/components/ui/list-pagination'
import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/filter-bar'
import { EmptyState } from '@/components/ui/empty-state'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { formatNumber } from '@/lib/format'

export const metadata: Metadata = { title: 'Occupants' }

export default async function OccupantsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const { q, page: pageParam } = await searchParams
  const [result, isHotel] = await Promise.all([
    getOccupantsPage(q, Number.parseInt(pageParam ?? '1', 10)),
    getServerBusinessType().then((t) => t === 'hotel'),
  ])
  const { rows: occupants, total, page, pageSize } = result

  const searchForm = (
    <form method="get" role="search" className="w-full sm:max-w-sm">
      <SearchInput
        name="q"
        defaultValue={q}
        placeholder={isHotel ? 'Search name or phone' : 'Search name, phone or student ID'}
        aria-label="Search occupants"
      />
    </form>
  )

  return (
    <>
      <PageHeader
        title="Occupants"
        description={q ? <><span className="num">{formatNumber(total)}</span> {total === 1 ? 'match' : 'matches'} for “{q}”</> : <><span className="num">{formatNumber(total)}</span> {total === 1 ? 'person' : 'people'} on record</>}
        actions={
          <>
            <Button variant="secondary" asChild leadingIcon={<ShieldCheck />}>
              <Link href="/occupants/id-verification">ID checks</Link>
            </Button>
            <Button variant="secondary" asChild leadingIcon={<Upload />}>
              <Link href="/occupants/bulk-import">Import</Link>
            </Button>
            <Button asChild leadingIcon={<Plus />}>
              <Link href="/occupants/new">Add occupant</Link>
            </Button>
          </>
        }
        mobileActions={
          <>
            <Button asChild leadingIcon={<Plus />} className="flex-1">
              <Link href="/occupants/new">Add occupant</Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton variant="secondary" label="More actions" icon={<MoreHorizontal />} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href="/occupants/id-verification"><ShieldCheck />ID checks</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/occupants/bulk-import"><Upload />Import occupants</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      {occupants.length === 0 && !q ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<Users />}
            title="No occupants yet"
            description="Add people one at a time, or import a spreadsheet of your residents."
            action={<Button asChild leadingIcon={<Plus />}><Link href="/occupants/new">Add occupant</Link></Button>}
            secondaryAction={<Button asChild variant="secondary" leadingIcon={<Upload />}><Link href="/occupants/bulk-import">Import</Link></Button>}
          />
        </div>
      ) : (
        <>
          <OccupantsTable
            isHotel={isHotel}
            query={q}
            toolbar={searchForm}
            footer={total > pageSize ? (
              <ListPagination bare pathname="/occupants" page={page} pageSize={pageSize} total={total} params={{ q }} />
            ) : undefined}
            occupants={occupants.map((o): OccupantRow => {
            // Pick the most relevant booking with a room:
            // checked_in > confirmed > pending_payment, prefer one that
            // covers today, then latest check_in_date.
            const STATUS_RANK: Record<string, number> = {
              checked_in: 0, confirmed: 1, pending_payment: 2,
            }
            const today = new Date().toISOString().slice(0, 10)
            const bookings = (Array.isArray(o.bookings) ? o.bookings : [])
              .filter((b) => STATUS_RANK[b.status] !== undefined && b.room)

            const activeBooking = bookings.sort((a, b) => {
              const ra = STATUS_RANK[a.status] ?? 99
              const rb = STATUS_RANK[b.status] ?? 99
              if (ra !== rb) return ra - rb
              const aCovers = a.check_in_date <= today && a.check_out_date > today ? 0 : 1
              const bCovers = b.check_in_date <= today && b.check_out_date > today ? 0 : 1
              if (aCovers !== bCovers) return aCovers - bCovers
              return b.check_in_date.localeCompare(a.check_in_date)
            })[0]

            const room = activeBooking?.room
              ? Array.isArray(activeBooking.room) ? activeBooking.room[0] : activeBooking.room
              : null
            return {
              id:          o.id,
              first_name:  o.first_name,
              last_name:   o.last_name,
              photo_url:   o.photo_url ?? null,
              student_id:  o.student_id ?? null,
              phone:       o.phone ?? null,
              institution: o.institution ?? null,
              status:      o.status,
              roomLabel:   room ? `Room ${room.room_number}` : null,
            }
            })}
          />
        </>
      )}
    </>
  )
}
