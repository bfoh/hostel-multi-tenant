'use client'

import { useState } from 'react'
import { Plus, Pin, PinOff, Trash2, MoreHorizontal, ClipboardList, SearchX } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/format'
import { useBulkSelect, BulkActionBar } from '@/components/ui/bulk-select'
import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Field } from '@/components/ui/field'
import { Input, Textarea, NativeSelect } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { Checkbox, CheckboxField } from '@/components/ui/checkbox'
import { SearchInput } from '@/components/ui/filter-bar'
import { EmptyState } from '@/components/ui/empty-state'
import { Alert } from '@/components/ui/alert'
import { Sheet, SheetContent, SheetFooter } from '@/components/ui/sheet'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useConfirm } from '@/components/ui/confirm-dialog'

interface Notice {
  id: string; title: string; body: string; category: string
  is_pinned: boolean; published_at: string; expires_at: string | null
}

const CAT_CONFIG: Record<string, { label: string; tone: 'neutral' | 'danger' | 'warning' | 'info' | 'success' }> = {
  general:     { label: 'General',     tone: 'neutral' },
  urgent:      { label: 'Urgent',      tone: 'danger' },
  maintenance: { label: 'Maintenance', tone: 'warning' },
  payment:     { label: 'Payment',     tone: 'info' },
  event:       { label: 'Event',       tone: 'success' },
}

function categoryOf(c: string) {
  return CAT_CONFIG[c] ?? { label: c ? c.charAt(0).toUpperCase() + c.slice(1).replace(/_/g, ' ') : 'General', tone: 'neutral' as const }
}

export function NoticesClient({ initialNotices }: { initialNotices: Notice[] }) {
  const confirm = useConfirm()
  const [notices, setNotices] = useState(initialNotices)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const [title, setTitle]       = useState('')
  const [body, setBody]         = useState('')
  const [category, setCategory] = useState('general')
  const [pinned, setPinned]     = useState(false)
  const [expiresAt, setExpiresAt] = useState('')

  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const filteredNotices = notices.filter((notice) => {
    if (terms.length === 0) return true
    const haystack = [notice.title, notice.body, notice.category].join(' ').toLowerCase()
    return terms.every((term) => haystack.includes(term))
  })
  const bulk = useBulkSelect(filteredNotices.map((n) => n.id))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setError(null)
    try {
      const res = await fetch('/api/notices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title, body, category, is_pinned: pinned,
          expires_at: expiresAt || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setNotices((prev) => [data, ...prev].sort((a, b) => (b.is_pinned ? 1 : 0) - (a.is_pinned ? 1 : 0)))
      setShowForm(false)
      setTitle(''); setBody(''); setCategory('general'); setPinned(false); setExpiresAt('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  async function togglePin(notice: Notice) {
    const res = await fetch(`/api/notices/${notice.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_pinned: !notice.is_pinned }),
    })
    if (res.ok) {
      setNotices((prev) =>
        prev.map((n) => n.id === notice.id ? { ...n, is_pinned: !n.is_pinned } : n)
          .sort((a, b) => (b.is_pinned ? 1 : 0) - (a.is_pinned ? 1 : 0))
      )
    }
  }

  async function remove(id: string) {
    const ok = await confirm({
      title: 'Delete this notice?',
      description: 'It will be removed from the resident portal straight away.',
      confirmLabel: 'Delete notice',
      tone: 'danger',
    })
    if (!ok) return
    setDeletingId(id)
    await fetch(`/api/notices/${id}`, { method: 'DELETE' })
    setNotices((prev) => prev.filter((n) => n.id !== id))
    setDeletingId(null)
  }

  const now = new Date()
  const isExpired = (n: Notice) => !!n.expires_at && new Date(n.expires_at) < now

  function rowActions(n: Notice) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton label={`Actions for ${n.title}`} icon={<MoreHorizontal />} size="sm" loading={deletingId === n.id} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem icon={n.is_pinned ? <PinOff /> : <Pin />} onSelect={() => togglePin(n)}>
            {n.is_pinned ? 'Unpin' : 'Pin to top'}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem icon={<Trash2 />} tone="danger" onSelect={() => remove(n.id)}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Announcements', href: '/communications' }, { label: 'Notice board' }]}
        title="Notice board"
        description="Announcements residents see on their portal. Pinned notices stay at the top."
        actions={
          <Button onClick={() => { setShowForm(true); setError(null) }} leadingIcon={<Plus />}>
            New notice
          </Button>
        }
      />

      {notices.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface">
          <EmptyState
            icon={<ClipboardList />}
            title="No notices yet"
            description="Post water cuts, quiet hours, events or payment reminders. Residents see them on their portal."
            action={<Button onClick={() => setShowForm(true)} leadingIcon={<Plus />}>New notice</Button>}
          />
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <SearchInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              placeholder="Search notices"
              aria-label="Search notices"
              className="w-full sm:max-w-xs"
            />
            <div className="sm:ml-auto">
              <BulkActionBar bulk={bulk} resource="notices" itemNoun="notice" />
            </div>
          </div>

          {filteredNotices.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface">
              <EmptyState
                size="sm"
                icon={<SearchX />}
                title="No notices match"
                description={`Nothing found for “${search.trim()}”.`}
                action={<Button variant="secondary" size="sm" onClick={() => setSearch('')}>Clear search</Button>}
              />
            </div>
          ) : (
            <ul role="list" className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
              {filteredNotices.map((n) => {
                const cat = categoryOf(n.category)
                const expired = isExpired(n)
                return (
                  <li key={n.id} className={cn('flex items-start gap-3 px-4 py-4 sm:px-5', expired && 'bg-surface-sunken/40')}>
                    {bulk.selectMode && (
                      <Checkbox
                        checked={bulk.isSelected(n.id)}
                        onCheckedChange={() => bulk.toggle(n.id)}
                        aria-label={`Select ${n.title}`}
                        className="mt-1"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        {n.is_pinned && (
                          <Pin className="size-4 shrink-0 text-brand-text" aria-label="Pinned" />
                        )}
                        <h3 className={cn('text-[15px] font-semibold leading-6', expired ? 'text-text-secondary' : 'text-text-primary')}>
                          {n.title}
                        </h3>
                        <Badge tone={cat.tone}>{cat.label}</Badge>
                        {expired && <StatusBadge status="expired" />}
                      </div>
                      <p className="mt-1 line-clamp-3 max-w-[80ch] whitespace-pre-wrap text-sm text-text-secondary">{n.body}</p>
                      <p className="mt-2 text-[13px] text-text-tertiary">
                        Posted {formatDate(n.published_at)}
                        {n.expires_at ? ` · ${expired ? 'Expired' : 'Expires'} ${formatDate(n.expires_at)}` : ' · No end date'}
                      </p>
                    </div>
                    <div className="shrink-0">{rowActions(n)}</div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}

      <Sheet open={showForm} onOpenChange={(o) => { setShowForm(o); if (!o) setError(null) }}>
        <SheetContent side="right" title="New notice" description="Residents see it on their portal as soon as you post it." bare className="sm:max-w-md">
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
              <Field label="Title" required>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} placeholder="e.g. Water off on Saturday morning" />
              </Field>
              <Field label="Message" required>
                <Textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={5} autoGrow maxLength={4000} placeholder="What residents need to know" />
              </Field>
              <Field label="Category">
                <NativeSelect value={category} onChange={(e) => setCategory(e.target.value)}>
                  {Object.entries(CAT_CONFIG).map(([v, c]) => (
                    <option key={v} value={v}>{c.label}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="End date" optional help="The notice is marked expired after this date.">
                <DatePicker value={expiresAt} onValueChange={setExpiresAt} clearable placeholder="No end date" />
              </Field>
              <CheckboxField
                label="Pin to top"
                description="Pinned notices show first on the portal."
                checked={pinned}
                onCheckedChange={(v) => setPinned(v === true)}
              />
              {error && <Alert tone="danger" title="Couldn't post the notice">{error}</Alert>}
            </div>
            <SheetFooter>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Post notice</Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </>
  )
}
