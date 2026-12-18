'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, Check, Bell, Users, Phone, MoreHorizontal, SearchX } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/format'
import { useBulkSelect, BulkActionBar } from '@/components/ui/bulk-select'
import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Field } from '@/components/ui/field'
import { Input, Textarea, NativeSelect } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { Checkbox } from '@/components/ui/checkbox'
import { FilterBar, FilterChip, SearchInput } from '@/components/ui/filter-bar'
import { EmptyState } from '@/components/ui/empty-state'
import { Alert } from '@/components/ui/alert'
import { TableCard, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { Sheet, SheetContent, SheetFooter } from '@/components/ui/sheet'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useConfirm } from '@/components/ui/confirm-dialog'

interface Category { id: string; name: string }
interface WLEntry {
  id: string
  status: string
  priority: number
  source: 'manual' | 'website' | 'whatsapp' | 'referral'
  contact_name: string | null
  contact_phone: string | null
  contact_email: string | null
  preferred_check_in: string | null
  preferred_duration: string | null
  notes: string | null
  message: string | null
  notified_at: string | null
  created_at: string
  room_categories?: { name: string } | null
  occupants?: { first_name: string; last_name: string; phone?: string; email?: string } | null
}

const SOURCE_LABEL: Record<WLEntry['source'], string> = {
  manual:   'Added by staff',
  website:  'Website',
  whatsapp: 'WhatsApp',
  referral: 'Referral',
}

function sourceLabel(src: string): string {
  return (SOURCE_LABEL as Record<string, string>)[src]
    ?? (src ? (src.charAt(0).toUpperCase() + src.slice(1)).replace(/_/g, ' ') : 'Unknown')
}

/** Priority is a number from 0 to 10 (what the form saves); 0 means none. */
function priorityLabel(p: unknown): string | null {
  const n = typeof p === 'number' ? p : typeof p === 'string' && p.trim() !== '' ? Number(p) : NaN
  return Number.isFinite(n) && n > 0 ? String(n) : null
}

export function WaitingListClient({
  initialEntries,
  categories,
  initialSource = 'all',
}: {
  initialEntries: WLEntry[]
  categories: Category[]
  initialSource?: string
}) {
  const confirm = useConfirm()
  const router  = useRouter()
  const [entries, setEntries] = useState(initialEntries)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving]   = useState(false)
  const [actingId, setActingId] = useState<string | null>(null)
  const [error, setError]     = useState<string | null>(null)
  const [sourceFilter, setSourceFilter] = useState<string>(initialSource)
  const [search, setSearch] = useState('')

  const sourceCounts = useMemo(() => {
    const c: Record<string, number> = { all: entries.length, website: 0, manual: 0, whatsapp: 0, referral: 0 }
    for (const e of entries) c[e.source] = (c[e.source] ?? 0) + 1
    return c
  }, [entries])

  const visibleEntries = useMemo(() => {
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return entries.filter((entry) => {
      if (sourceFilter !== 'all' && entry.source !== sourceFilter) return false
      if (terms.length === 0) return true
      const haystack = [
        entry.contact_name,
        entry.contact_phone,
        entry.contact_email,
        entry.notes,
        entry.message,
        entry.room_categories?.name,
        entry.occupants?.first_name,
        entry.occupants?.last_name,
        entry.occupants?.phone,
        entry.occupants?.email,
      ].filter(Boolean).join(' ').toLowerCase()
      return terms.every((term) => haystack.includes(term))
    })
  }, [entries, sourceFilter, search])

  const bulk = useBulkSelect(visibleEntries.map((e) => e.id))

  const [form, setForm] = useState({
    contact_name:      '',
    contact_phone:     '',
    contact_email:     '',
    category_id:       '',
    preferred_check_in:'',
    preferred_duration:'',
    notes:             '',
    priority:          '0',
  })

  function resetForm() {
    setForm({ contact_name: '', contact_phone: '', contact_email: '',
              category_id: '', preferred_check_in: '', preferred_duration: '',
              notes: '', priority: '0' })
  }

  async function addEntry() {
    if (!form.contact_name.trim()) { setError('Name is required'); return }
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/waiting-list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          category_id: form.category_id || null,
          priority: parseInt(form.priority) || 0,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setShowForm(false)
      resetForm()
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  async function updateStatus(id: string, status: string) {
    setActingId(id)
    setError(null)
    try {
      const res = await fetch(`/api/waiting-list/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? `Failed (${res.status})`)
      }
      setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, status } : e)))
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setActingId(null)
    }
  }

  async function markNotified(id: string) {
    setActingId(id)
    setError(null)
    try {
      const notified_at = new Date().toISOString()
      const res = await fetch(`/api/waiting-list/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notified_at }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? `Failed (${res.status})`)
      }
      setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, notified_at } : e)))
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setActingId(null)
    }
  }

  async function remove(id: string) {
    const ok = await confirm({
      title: 'Remove from the waiting list?',
      description: 'The entry and its enquiry message will be deleted.',
      confirmLabel: 'Remove',
      tone: 'danger',
    })
    if (!ok) return
    setActingId(id)
    setError(null)
    try {
      const res = await fetch(`/api/waiting-list/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? `Failed (${res.status})`)
      }
      setEntries((prev) => prev.filter((e) => e.id !== id))
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setActingId(null)
    }
  }

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }))

  function rowActions(entry: WLEntry, name: string | null, block = false) {
    const loading = actingId === entry.id
    return (
      <div className={cn('flex items-center justify-end gap-1', block && 'w-full gap-2')}>
        {entry.status === 'waiting' && (
          <Button size="sm" variant="secondary" className={cn(block && 'flex-1')} leadingIcon={<Check />} loading={loading} onClick={() => updateStatus(entry.id, 'offered')}>
            Offer room
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton label={`More actions for ${name ?? 'this entry'}`} icon={<MoreHorizontal />} size="sm" loading={loading && entry.status !== 'waiting'} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {!entry.notified_at && (
              <DropdownMenuItem icon={<Bell />} onSelect={() => markNotified(entry.id)}>
                Mark as notified
              </DropdownMenuItem>
            )}
            {(() => { const ph = entry.occupants?.phone ?? entry.contact_phone; return ph ? (
              <DropdownMenuItem asChild>
                <a href={`tel:${ph}`}><Phone className="size-4" aria-hidden="true" /><span className="flex-1">Call {ph}</span></a>
              </DropdownMenuItem>
            ) : null })()}
            <DropdownMenuSeparator />
            <DropdownMenuItem icon={<Trash2 />} tone="danger" onSelect={() => remove(entry.id)}>
              Remove from list
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    )
  }

  const rows = visibleEntries.map((entry) => {
    const occ = Array.isArray(entry.occupants) ? entry.occupants[0] : entry.occupants
    const cat = Array.isArray(entry.room_categories) ? entry.room_categories[0] : entry.room_categories
    const name = occ ? `${occ.first_name} ${occ.last_name}` : entry.contact_name
    const phone = occ?.phone ?? entry.contact_phone
    const email = occ?.email ?? entry.contact_email
    return { entry, cat, name, phone, email }
  })

  const statusBadge = (e: WLEntry) =>
    <StatusBadge status={e.status} label={e.status === 'notified' ? 'Notified' : undefined} />

  return (
    <>
      <PageHeader
        title="Waiting list and enquiries"
        description="People waiting for a room, and enquiries from your website and WhatsApp."
        meta={entries.length > 0 ? <Badge tone="neutral">{entries.length} open</Badge> : undefined}
        actions={
          <Button onClick={() => { setShowForm(true); setError(null) }} leadingIcon={<Plus />}>
            Add to list
          </Button>
        }
      />

      {error && !showForm && (
        <Alert
          tone="danger"
          title="That didn't work"
          className="mb-4"
          action={<Button size="sm" variant="ghost" onClick={() => setError(null)}>Dismiss</Button>}
        >
          {error}
        </Alert>
      )}

      {entries.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface">
          <EmptyState
            icon={<Users />}
            title="No one is waiting"
            description="Add people who are waiting for a room. Enquiries from your website show here on their own."
            action={<Button onClick={() => setShowForm(true)} leadingIcon={<Plus />}>Add to list</Button>}
          />
        </div>
      ) : (
        <>
          {/* On phone, Select shares the search row instead of sitting alone;
              on desktop it stays at the end of the bar. */}
          <FilterBar
            className={visibleEntries.length > 0 ? 'max-lg:[&>div:last-child]:hidden' : undefined}
            search={
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-[10rem] flex-1">
                  <SearchInput
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onClear={() => setSearch('')}
                    placeholder="Search"
                    aria-label="Search the waiting list"
                  />
                </div>
                {visibleEntries.length > 0 && (
                  <div className="ml-auto shrink-0 lg:hidden">
                    <BulkActionBar bulk={bulk} resource="waiting_list" itemNoun="entry" />
                  </div>
                )}
              </div>
            }
            filters={(['all', 'website', 'whatsapp', 'manual', 'referral'] as const).map((src) => (
              <FilterChip
                key={src}
                active={sourceFilter === src}
                count={sourceCounts[src] ?? 0}
                onClick={() => setSourceFilter(src)}
              >
                {src === 'all' ? 'All sources' : SOURCE_LABEL[src]}
              </FilterChip>
            ))}
            actions={visibleEntries.length > 0 ? <BulkActionBar bulk={bulk} resource="waiting_list" itemNoun="entry" /> : undefined}
          />

          {visibleEntries.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface">
              <EmptyState
                size="sm"
                icon={<SearchX />}
                title={search ? 'No one matches' : sourceFilter === 'website' ? 'No website enquiries yet' : 'No one from this source'}
                description={search ? `Nothing found for “${search.trim()}”.` : sourceFilter === 'website' ? 'Enquiries sent from your public website will show here.' : 'Try another source.'}
                action={<Button variant="secondary" size="sm" onClick={() => { setSearch(''); setSourceFilter('all') }}>Show everyone</Button>}
              />
            </div>
          ) : (
            <>
              <div className="hidden md:block">
                <TableCard>
                  <Table>
                    <THead>
                      <TR>
                        {bulk.selectMode && (
                          <TH className="w-10">
                            <Checkbox checked={bulk.allSelected} onCheckedChange={bulk.toggleAll} aria-label="Select all" />
                          </TH>
                        )}
                        <TH>Contact</TH>
                        <TH>Wants</TH>
                        <TH>Source</TH>
                        <TH>Status</TH>
                        <TH align="right">Priority</TH>
                        <TH>Added</TH>
                        <TH><span className="sr-only">Actions</span></TH>
                      </TR>
                    </THead>
                    <TBody>
                      {rows.map(({ entry, cat, name, phone, email }) => (
                        <TR key={entry.id} selected={bulk.isSelected(entry.id)}>
                          {bulk.selectMode && (
                            <TD>
                              <Checkbox checked={bulk.isSelected(entry.id)} onCheckedChange={() => bulk.toggle(entry.id)} aria-label={`Select ${name ?? 'entry'}`} />
                            </TD>
                          )}
                          <TD className="max-w-0 w-[34%] whitespace-normal py-3">
                            <p className="truncate font-medium text-text-primary">{name ?? 'No name'}</p>
                            <p className="flex flex-wrap gap-x-3 text-[13px] text-text-tertiary">
                              {phone && <a href={`tel:${phone}`} className="num hover:text-text-primary hover:underline">{phone}</a>}
                              {email && <a href={`mailto:${email}`} className="truncate hover:text-text-primary hover:underline">{email}</a>}
                            </p>
                            {(entry.message || entry.notes) && (
                              <p className="mt-1 line-clamp-2 text-[13px] text-text-secondary">
                                {entry.message ? <>“{entry.message}”</> : <>Note: {entry.notes}</>}
                              </p>
                            )}
                          </TD>
                          <TD className="whitespace-normal">
                            <p className="text-text-primary">{cat?.name ?? 'Any room type'}</p>
                            <p className="text-[13px] text-text-tertiary">
                              {entry.preferred_check_in ? `From ${formatDate(entry.preferred_check_in)}` : 'Any date'}
                              {entry.preferred_duration ? ` · ${entry.preferred_duration}` : ''}
                            </p>
                          </TD>
                          <TD><Badge tone="neutral">{sourceLabel(entry.source)}</Badge></TD>
                          <TD>
                            {statusBadge(entry)}
                            {entry.notified_at && entry.status !== 'notified' && (
                              <p className="mt-1 text-[13px] text-text-tertiary">Notified {formatDate(entry.notified_at, 'dayMonth')}</p>
                            )}
                          </TD>
                          <TD align="right" className={cn(!priorityLabel(entry.priority) && 'text-text-tertiary')}>
                            {priorityLabel(entry.priority) ?? '—'}
                          </TD>
                          <TD className="whitespace-nowrap text-text-secondary">{formatDate(entry.created_at, 'dayMonth')}</TD>
                          <TD align="right" className="w-px whitespace-nowrap">{rowActions(entry, name)}</TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                </TableCard>
              </div>

              <ul role="list" className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface md:hidden">
                {rows.map(({ entry, cat, name, phone }) => (
                  <li key={entry.id} className="flex gap-3 px-4 py-3.5">
                    {bulk.selectMode && (
                      <Checkbox className="mt-1" checked={bulk.isSelected(entry.id)} onCheckedChange={() => bulk.toggle(entry.id)} aria-label={`Select ${name ?? 'entry'}`} />
                    )}
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <p className="min-w-0 truncate text-[15px] font-medium leading-5 text-text-primary">{name ?? 'No name'}</p>
                        {statusBadge(entry)}
                      </div>
                      <p className="text-[13px] text-text-secondary">
                        {cat?.name ?? 'Any room type'} · {entry.preferred_check_in ? `from ${formatDate(entry.preferred_check_in)}` : 'any date'}
                      </p>
                      {entry.message && <p className="line-clamp-2 text-[13px] text-text-secondary">“{entry.message}”</p>}
                      {/* Source and phone share one meta line; actions get their own row. */}
                      <div className="flex items-center justify-between gap-2">
                      <p className="flex min-w-0 items-center gap-x-1.5 text-[13px] text-text-tertiary">
                        <span className="shrink-0">{sourceLabel(entry.source)}</span>
                        {phone && (
                          <>
                            <span aria-hidden="true">·</span>
                            <a href={`tel:${phone}`} className="num inline-flex min-h-11 min-w-0 items-center gap-1 whitespace-nowrap hover:text-text-primary">
                              <Phone className="size-3.5 shrink-0" aria-hidden="true" />{phone}
                            </a>
                          </>
                        )}
                      </p>
                      {entry.status !== 'waiting' && rowActions(entry, name)}
                      </div>
                      {entry.status === 'waiting' && <div className="-mt-1">{rowActions(entry, name, true)}</div>}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <Sheet open={showForm} onOpenChange={(o) => { setShowForm(o); if (!o) setError(null) }}>
        <SheetContent side="right" title="Add to the waiting list" description="We'll keep them here until a room opens up." bare className="sm:max-w-md">
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
            <Field label="Full name" required>
              <Input value={form.contact_name} onChange={(e) => set('contact_name')(e.target.value)} placeholder="e.g. Kwame Mensah" />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Phone" optional>
                <Input type="tel" value={form.contact_phone} onChange={(e) => set('contact_phone')(e.target.value)} placeholder="024 123 4567" />
              </Field>
              <Field label="Email" optional>
                <Input type="email" value={form.contact_email} onChange={(e) => set('contact_email')(e.target.value)} placeholder="name@example.com" />
              </Field>
            </div>
            <Field label="Room type">
              <NativeSelect value={form.category_id} onChange={(e) => set('category_id')(e.target.value)}>
                <option value="">Any room type</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </NativeSelect>
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Preferred check-in" optional>
                <DatePicker value={form.preferred_check_in} onValueChange={set('preferred_check_in')} clearable placeholder="Any date" />
              </Field>
              <Field label="Priority" help="0 to 10. Higher shows first.">
                <Input type="number" inputMode="numeric" min={0} max={10} value={form.priority} onChange={(e) => set('priority')(e.target.value)} />
              </Field>
            </div>
            <Field label="Notes" optional>
              <Textarea value={form.notes} onChange={(e) => set('notes')(e.target.value)} rows={3} autoGrow placeholder="Any special requirements" />
            </Field>
            {error && <Alert tone="danger" title="Couldn't add them">{error}</Alert>}
          </div>
          <SheetFooter>
            <Button variant="secondary" onClick={() => { setShowForm(false); resetForm() }}>Cancel</Button>
            <Button onClick={addEntry} loading={saving} leadingIcon={<Plus />}>Add to list</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  )
}
