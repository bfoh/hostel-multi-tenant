import type { Metadata } from 'next'
import Link from 'next/link'
import {
  BedDouble, CreditCard, LogIn, LogOut, User,
  Settings, HardHat, Shield, FileText, RefreshCw,
  ClipboardList,
} from 'lucide-react'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { applySearchTerms, DEFAULT_LIST_PAGE_SIZE, normalisePage } from '@/lib/data/listing'
import { ListPagination } from '@/components/ui/list-pagination'
import { formatDate, formatDateTime, formatNumber, formatRelative, formatTime, toISODate } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { FilterBar, SearchInput } from '@/components/ui/filter-bar'
import { Card } from '@/components/ui/card'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Activity Log' }

function humanAction(action: string) {
  const s = action.replace(/[._]/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function humanWord(s: string) {
  const t = s.replace(/_/g, ' ')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

// Mirrors filterChipClass() in components/ui/filter-bar (a client module, so
// it can't be called from this server page).
function chipClass(active: boolean) {
  return cn(
    'inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] font-medium transition-colors duration-fast md:h-8',
    active
      ? 'border-brand bg-brand text-brand-fg'
      : 'border-border-strong bg-surface text-text-secondary hover:border-border-input hover:text-text-primary',
  )
}

function dayLabel(iso: string) {
  const day = toISODate(new Date(iso))
  const today = toISODate(new Date())
  const yesterday = toISODate(new Date(Date.now() - 86_400_000))
  if (day === today) return 'Today'
  if (day === yesterday) return 'Yesterday'
  return formatDate(iso)
}

const ACTION_CONFIG: Record<string, { label: string; icon: React.ElementType }> = {
  'booking.created':       { label: 'Booking created',       icon: BedDouble },
  'booking.status':        { label: 'Booking status changed', icon: RefreshCw },
  'booking.cancelled':     { label: 'Booking cancelled',     icon: BedDouble },
  'payment.recorded':      { label: 'Payment recorded',      icon: CreditCard },
  'payment.status':        { label: 'Payment status changed', icon: CreditCard },
  'occupant.created':      { label: 'Occupant added',        icon: User },
  'occupant.updated':      { label: 'Occupant updated',      icon: User },
  'room.status':           { label: 'Room status changed',   icon: BedDouble },
  'maintenance.created':   { label: 'Work order created',    icon: HardHat },
  'maintenance.status':    { label: 'Work order updated',    icon: HardHat },
  'security.incident':     { label: 'Incident reported',     icon: Shield },
  'security.visitor':      { label: 'Visitor logged',        icon: User },
  'auth.login':            { label: 'User signed in',        icon: LogIn },
  'auth.logout':           { label: 'User signed out',       icon: LogOut },
  'settings.updated':      { label: 'Settings updated',      icon: Settings },
  'invoice.downloaded':    { label: 'Invoice downloaded',    icon: FileText },
}

function getConfig(action: string) {
  // Exact match first, then prefix match
  if (ACTION_CONFIG[action]) return ACTION_CONFIG[action]
  const prefix = Object.keys(ACTION_CONFIG).find(k => action.startsWith(k.split('.')[0]))
  if (prefix) return ACTION_CONFIG[prefix]
  return { label: action, icon: ClipboardList }
}

const ENTITY_LINKS: Record<string, (id: string) => string> = {
  booking:     (id) => `/bookings/${id}`,
  occupant:    (id) => `/occupants/${id}`,
  room:        (id) => `/rooms/${id}`,
  maintenance: (id) => `/maintenance/${id}`,
  invoice:     (id) => `/invoices/${id}`,
}

const FILTERS = [
  { value: 'all',         label: 'All' },
  { value: 'booking',     label: 'Bookings' },
  { value: 'payment',     label: 'Payments' },
  { value: 'occupant',    label: 'Occupants' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'security',    label: 'Security' },
  { value: 'auth',        label: 'Sign-ins' },
]

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; actor?: string; q?: string; page?: string }>
}) {
  const { filter = 'all', actor = '', q: rawSearch = '', page: pageParam } = await searchParams
  const search = rawSearch || actor
  const supabase = await createTenantAdminClientFromHeaders()

  let query = supabase
    .from('audit_log')
    .select('id, actor_name, actor_role, action, entity_type, entity_id, description, occurred_at', { count: 'exact' })
    .order('occurred_at', { ascending: false })

  if (filter !== 'all') {
    query = query.like('action', `${filter}.%`)
  }

  query = applySearchTerms(
    query,
    ['actor_name', 'actor_role', 'action', 'entity_type', 'description'],
    search,
  )

  const page = normalisePage(pageParam)
  const offset = (page - 1) * DEFAULT_LIST_PAGE_SIZE
  const { data: entries, count } = await query.range(offset, offset + DEFAULT_LIST_PAGE_SIZE - 1)

  const log = entries ?? []
  const total = count ?? 0

  // Group consecutive entries by day for the feed.
  const groups: { label: string; items: typeof log }[] = []
  for (const entry of log) {
    const label = dayLabel(entry.occurred_at)
    const last = groups[groups.length - 1]
    if (last && last.label === label) last.items.push(entry)
    else groups.push({ label, items: [entry] })
  }
  const filterLabel = FILTERS.find((f) => f.value === filter)?.label

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        className="mb-0"
        title="Activity log"
        description="Everything done in your account, and who did it."
      />

      <form method="GET" action="/activity">
        {filter !== 'all' && <input type="hidden" name="filter" value={filter} />}
        <FilterBar
          search={
            <div className="flex gap-2">
              <SearchInput
                name="q"
                defaultValue={search}
                placeholder="Search activity"
                aria-label="Search people, actions or details"
                className="w-full sm:w-72"
              />
              <Button type="submit" variant="secondary">Search</Button>
            </div>
          }
          filters={
            <nav aria-label="Filter activity" className="flex gap-2">
              {FILTERS.map((f) => (
                <Link
                  key={f.value}
                  href={`/activity?filter=${f.value}${search ? `&q=${encodeURIComponent(search)}` : ''}`}
                  aria-current={filter === f.value ? 'page' : undefined}
                  className={chipClass(filter === f.value)}
                >
                  {f.label}
                </Link>
              ))}
            </nav>
          }
        />
      </form>

      {log.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClipboardList />}
            title={search || filter !== 'all' ? 'No matching activity' : 'No activity yet'}
            description={
              search || filter !== 'all'
                ? 'Try another filter or search.'
                : 'Actions taken in your account appear here.'
            }
            action={
              search || filter !== 'all' ? (
                <Button variant="secondary" asChild><Link href="/activity">Clear filters</Link></Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden">
            {groups.map((g) => (
              <section key={g.label} aria-label={g.label}>
                <h2 className="sticky top-0 z-[1] border-b border-border-muted bg-surface-raised px-4 py-2 text-xs font-medium text-text-secondary sm:px-5">
                  {g.label}
                </h2>
                <ol className="divide-y divide-border-muted">
                  {g.items.map((entry) => {
                    const cfg  = getConfig(entry.action)
                    const Icon = cfg.icon
                    const entityLink = entry.entity_type && entry.entity_id
                      ? ENTITY_LINKS[entry.entity_type]?.(entry.entity_id)
                      : null
                    const within24h = Date.now() - new Date(entry.occurred_at).getTime() < 86_400_000

                    return (
                      <li key={entry.id} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                        <span className="relative shrink-0">
                          <Avatar name={entry.actor_name ?? 'System'} size="lg" />
                          <span className="absolute -bottom-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full border-2 border-surface bg-surface-sunken text-text-secondary">
                            <Icon className="size-3" aria-hidden="true" />
                          </span>
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-3">
                            <p className="text-sm text-text-primary">
                              <span className="font-medium">{entry.actor_name ?? 'System'}</span>
                              <span className="text-text-secondary"> · {cfg.label.charAt(0).toLowerCase() + cfg.label.slice(1)}</span>
                            </p>
                            <time
                              dateTime={entry.occurred_at}
                              title={formatDateTime(entry.occurred_at)}
                              className="shrink-0 whitespace-nowrap text-xs text-text-tertiary"
                            >
                              {within24h ? formatRelative(entry.occurred_at) : formatTime(entry.occurred_at)}
                            </time>
                          </div>

                          {entry.description && (
                            <p className="mt-0.5 text-[13px] leading-snug text-text-secondary">{entry.description}</p>
                          )}

                          {(entry.actor_role || entry.entity_type) && (
                            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-tertiary">
                              {entry.actor_role && <span>{humanWord(entry.actor_role)}</span>}
                              {entityLink ? (
                                <Link href={entityLink} className="font-medium text-brand-text hover:underline">
                                  View {entry.entity_type}
                                </Link>
                              ) : entry.entity_type ? (
                                <span>{humanWord(entry.entity_type)}</span>
                              ) : null}
                            </p>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </section>
            ))}

            <div className="border-t border-border-muted bg-surface-raised px-4 py-2.5 sm:px-5">
              <p className="text-xs text-text-tertiary">
                {formatNumber(total)} event{total !== 1 ? 's' : ''}
                {filter !== 'all' && filterLabel ? ` · ${filterLabel.toLowerCase()}` : ''}
                {search ? ` · matching “${search}”` : ''}
              </p>
            </div>
          </Card>
          <ListPagination pathname="/activity" page={page} pageSize={DEFAULT_LIST_PAGE_SIZE} total={total} params={{ filter: filter === 'all' ? undefined : filter, q: search }} />
        </>
      )}
    </div>
  )
}
