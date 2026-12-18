import type { Metadata } from 'next'
import Link from 'next/link'
import { Package, Plus, SearchX } from 'lucide-react'
import { getLfItemsPage, getLfStats } from '@/lib/data/lost-found'
import { LostFoundTable, type LfRow } from '@/components/lost-found/lost-found-table'
import { ListPagination } from '@/components/ui/list-pagination'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/feedback'
import { SearchInput } from '@/components/ui/filter-bar'
import { LinkTabs } from '@/components/ui/tabs'

export const metadata: Metadata = { title: 'Lost and found' }

export default async function LostFoundPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>
}) {
  const { status = 'unclaimed', q, page: pageParam } = await searchParams
  const [result, stats] = await Promise.all([
    getLfItemsPage({ status, q, page: Number.parseInt(pageParam ?? '1', 10) }),
    getLfStats(),
  ])
  const { rows: items, total, page, pageSize } = result

  const href = (s: string) => {
    const p = new URLSearchParams()
    if (s !== 'unclaimed') p.set('status', s)
    if (q) p.set('q', q)
    const qs = p.toString()
    return qs ? `/lost-found?${qs}` : '/lost-found'
  }
  const TABS: { value: string; label: string; count?: number }[] = [
    { value: 'unclaimed', label: 'Unclaimed', count: stats.unclaimed },
    { value: 'claimed',   label: 'Claimed',   count: stats.claimed },
    { value: 'donated',   label: 'Donated' },
    { value: 'disposed',  label: 'Disposed' },
    { value: 'all',       label: 'All',       count: stats.total },
  ]
  const activeTab = TABS.some((t) => t.value === status) ? status : 'unclaimed'
  const logButton = (
    <Button leadingIcon={<Plus />} asChild>
      <Link href="/lost-found/new">Log item</Link>
    </Button>
  )

  return (
    <div>
      <PageHeader
        title="Lost and found"
        description="Items handed in at the desk, and getting them back to their owners."
        actions={logButton}
      />

      <LinkTabs
        aria-label="Filter by status"
        className="mb-4"
        active={href(activeTab)}
        items={TABS.map((t) => ({ href: href(t.value), label: t.label, count: t.count }))}
      />

      <form method="GET" role="search" className="mb-4 w-full lg:max-w-sm">
        {status !== 'unclaimed' && <input type="hidden" name="status" value={status} />}
        <SearchInput name="q" defaultValue={q} placeholder="Search items" aria-label="Search lost and found items" />
      </form>

      {items.length === 0 ? (
        <Card>
          {q || status !== 'unclaimed' ? (
            <EmptyState
              icon={<SearchX />}
              title={q ? 'No items match your search' : 'Nothing here'}
              description={q ? 'Try another word, or look under All.' : 'No items have this status.'}
              action={
                <Button variant="secondary" asChild>
                  <Link href="/lost-found">Back to unclaimed</Link>
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<Package />}
              title="No unclaimed items"
              description="When something is handed in, log it here so its owner can get it back."
              action={logButton}
            />
          )}
        </Card>
      ) : (
        <>
          <LostFoundTable
            items={items.map((item: any): LfRow => ({
            id:             item.id,
            description:    item.description,
            category:       item.category,
            found_date:     item.found_date,
            found_location: item.found_location ?? null,
            status:         item.status,
            occupantName:   item.occupant
              ? `${item.occupant.first_name} ${item.occupant.last_name}`
              : null,
            }))}
          />
          <div className="mt-4">
            <ListPagination
              pathname="/lost-found"
              page={page}
              pageSize={pageSize}
              total={total}
              params={{ status: status === 'unclaimed' ? undefined : status, q }}
            />
          </div>
        </>
      )}
    </div>
  )
}
