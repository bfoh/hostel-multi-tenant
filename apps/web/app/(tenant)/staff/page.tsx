import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus, SearchX, UserCog } from 'lucide-react'

import { getStaffPage, getStaffStats } from '@/lib/data/staff'
import { ListPagination } from '@/components/ui/list-pagination'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ListRow } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/feedback'
import { SearchInput } from '@/components/ui/filter-bar'
import { StaffNav } from '@/components/staff/staff-nav'
import { StaffRowMenu } from '@/components/staff/staff-row-menu'
import { employmentLabel, roleLine } from '@/components/staff/format'

export const metadata: Metadata = { title: 'Staff' }

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const { q, page: pageParam } = await searchParams
  const [result, stats] = await Promise.all([
    getStaffPage(q, Number.parseInt(pageParam ?? '1', 10)),
    getStaffStats(),
  ])
  const { rows: staff, total: filteredTotal, page, pageSize } = result
  const { total, active, fullTime } = stats

  const summary = total === 0
    ? 'Add your team to track attendance, leave and payroll.'
    : `${total} ${total === 1 ? 'person' : 'people'} · ${active} active · ${fullTime} full time`

  return (
    <div>
      <PageHeader
        title="Staff"
        description={summary}
        actions={
          <Button asChild leadingIcon={<Plus />}>
            <Link href="/staff/new">Add staff</Link>
          </Button>
        }
        toolbar={<StaffNav />}
      />

      {(total > 0 || q) && (
        <form method="get" role="search" className="mb-4 w-full sm:max-w-xs">
          <SearchInput name="q" defaultValue={q} placeholder="Search name, job title or department" aria-label="Search staff" />
        </form>
      )}

      <TableCard
        footer={filteredTotal > pageSize ? <ListPagination pathname="/staff" page={page} pageSize={pageSize} total={filteredTotal} params={{ q }} bare /> : undefined}
      >
        {staff.length === 0 ? (
          q ? (
            <EmptyState
              icon={<SearchX />}
              title="No one matches your search"
              description={`Nothing matches “${q}”. Try a first name, job title or department.`}
              action={<Button asChild variant="secondary"><Link href="/staff">Clear search</Link></Button>}
            />
          ) : (
            <EmptyState
              icon={<UserCog />}
              title="No staff yet"
              description="Add your first team member to start tracking attendance, leave and payroll."
              action={<Button asChild leadingIcon={<Plus />}><Link href="/staff/new">Add staff</Link></Button>}
            />
          )
        ) : (
          <>
            <div className="hidden md:block">
              <Table caption="Staff">
                <THead>
                  <TR>
                    <TH>Name</TH>
                    <TH>Role</TH>
                    <TH className="hidden lg:table-cell">Type</TH>
                    <TH align="right" className="hidden lg:table-cell">Basic salary</TH>
                    <TH>Status</TH>
                    <TH><span className="sr-only">Actions</span></TH>
                  </TR>
                </THead>
                <TBody>
                  {staff.map((s) => {
                    const name = `${s.first_name} ${s.last_name}`
                    const hasAccount = !!(s as any).user_id
                    return (
                      <TR key={s.id} href={`/staff/${s.id}`}>
                        <TD>
                          <div className="flex items-center gap-3">
                            <Avatar name={name} src={s.photo_url ?? undefined} size="md" />
                            <div className="min-w-0">
                              <RowLink href={`/staff/${s.id}`}>{name}</RowLink>
                              {s.phone && <p className="text-xs text-text-tertiary">{s.phone}</p>}
                            </div>
                          </div>
                        </TD>
                        <TD muted>{roleLine(s.job_title, s.department) || '—'}</TD>
                        <TD muted className="hidden lg:table-cell">{employmentLabel(s.employment_type)}</TD>
                        <TD align="right" className="hidden lg:table-cell">
                          {s.basic_salary ? <><Money value={s.basic_salary} /><span className="text-text-tertiary"> /mo</span></> : <span className="text-text-tertiary">—</span>}
                        </TD>
                        <TD><StatusBadge status={s.is_active ? 'active' : 'inactive'} /></TD>
                        <TD actions>
                          <StaffRowMenu staffId={s.id} staffName={name} hasEmail={!!s.email} hasAccount={hasAccount} />
                        </TD>
                      </TR>
                    )
                  })}
                </TBody>
              </Table>
            </div>
            <ul role="list" className="divide-y divide-border-muted md:hidden">
              {staff.map((s) => {
                const name = `${s.first_name} ${s.last_name}`
                return (
                  <ListRow
                    key={s.id}
                    href={`/staff/${s.id}`}
                    leading={<Avatar name={name} src={s.photo_url ?? undefined} size="lg" />}
                    title={name}
                    subtitle={roleLine(s.job_title, s.department) || employmentLabel(s.employment_type)}
                    meta={s.is_active ? undefined : <StatusBadge status="inactive" size="sm" />}
                  />
                )
              })}
            </ul>
          </>
        )}
      </TableCard>
    </div>
  )
}
