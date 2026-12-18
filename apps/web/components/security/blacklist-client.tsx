'use client'

import { useState } from 'react'
import { MoreHorizontal, Phone, ShieldCheck, ShieldOff, Trash2, UserX } from 'lucide-react'

import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { SearchInput } from '@/components/ui/filter-bar'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { formatDate, toISODate } from '@/lib/format'

interface BlacklistEntry {
  id: string
  occupant_id?: string | null
  phone?: string | null
  reason: string
  severity: 'warning' | 'banned'
  is_active: boolean
  expires_at?: string | null
  created_at: string
  occupants?: { first_name: string; last_name: string; phone?: string; email?: string; photo_url?: string } | null
}

const SEV_STYLES: Record<string, { tone: 'danger' | 'warning'; label: string }> = {
  banned:  { tone: 'danger',  label: 'Banned' },
  warning: { tone: 'warning', label: 'Warning' },
}
// Unknown severities (old rows, typos) must never crash the list.
const sevOf = (s: string | null | undefined) => SEV_STYLES[s ?? ''] ?? { tone: 'warning' as const, label: s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Flagged' }

export function BlacklistClient({ initialEntries }: { initialEntries: BlacklistEntry[] }) {
  const confirm = useConfirm()
  const [entries, setEntries] = useState(initialEntries)
  const [showAll, setShowAll] = useState(false)
  const [saving, setSaving]   = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')

  // New entry form
  const [phone, setPhone]       = useState('')
  const [reason, setReason]     = useState('')
  const [severity, setSeverity] = useState<'warning' | 'banned'>('banned')
  const [expiresAt, setExpiresAt] = useState('')
  const [adding, setAdding]     = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const activeCount = entries.filter((e) => e.is_active).length
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const displayed = entries.filter((entry) => {
    if (!showAll && !entry.is_active) return false
    if (terms.length === 0) return true
    const haystack = [
      entry.phone,
      entry.reason,
      entry.severity,
      entry.occupants?.first_name,
      entry.occupants?.last_name,
      entry.occupants?.phone,
      entry.occupants?.email,
    ].filter(Boolean).join(' ').toLowerCase()
    return terms.every((term) => haystack.includes(term))
  })

  async function lift(entry: BlacklistEntry, name: string) {
    const ok = await confirm({
      title: `Lift the ban on ${name}?`,
      description: 'They’ll be able to book and check in again. The entry stays in the history.',
      confirmLabel: 'Lift ban',
    })
    if (!ok) return
    setSaving(entry.id)
    try {
      const res = await fetch(`/api/blacklist/${entry.id}`, { method: 'PATCH' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Try again in a moment')
      setEntries((prev) => prev.map((e) => e.id === entry.id ? { ...e, is_active: false } : e))
      toast.success('Ban lifted', name)
    } catch (err) {
      toast.error('Couldn’t lift the ban', err instanceof Error ? err.message : undefined)
    } finally {
      setSaving(null)
    }
  }

  async function remove(entry: BlacklistEntry, name: string) {
    const ok = await confirm({
      title: `Delete the entry for ${name}?`,
      description: 'This removes it from the history too. It can’t be undone.',
      confirmLabel: 'Delete entry',
      tone: 'danger',
    })
    if (!ok) return
    setSaving(entry.id)
    try {
      const res = await fetch(`/api/blacklist/${entry.id}`, { method: 'DELETE' })
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? 'Try again in a moment') }
      setEntries((prev) => prev.filter((e) => e.id !== entry.id))
      toast.success('Entry deleted')
    } catch (err) {
      toast.error('Couldn’t delete the entry', err instanceof Error ? err.message : undefined)
    } finally {
      setSaving(null)
    }
  }

  async function addEntry(e: React.FormEvent) {
    e.preventDefault()
    if (!phone && !reason) { setFormError('Enter a phone number and a reason.'); return }
    if (!phone) { setFormError('Enter the phone number to block.'); return }
    if (!reason) { setFormError('Say why this number is being blocked.'); return }
    setAdding(true); setFormError(null)
    try {
      const res = await fetch('/api/blacklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phone.trim(),
          reason,
          severity,
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Try again in a moment')
      setEntries((prev) => [data, ...prev])
      setShowForm(false)
      toast.success('Number added to the blacklist', phone.trim())
      setPhone(''); setReason(''); setSeverity('banned'); setExpiresAt('')
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Couldn’t add the entry.')
    } finally {
      setAdding(false)
    }
  }

  const addButton = (
    <Button leadingIcon={<UserX />} onClick={() => { setShowForm(true); setFormError(null) }}>
      Add by phone
    </Button>
  )

  return (
    <>
      <PageHeader
        title="Blacklist"
        breadcrumbs={[{ label: 'Security', href: '/security' }, { label: 'Blacklist' }]}
        description={`${activeCount} active ${activeCount === 1 ? 'entry' : 'entries'}. People here are flagged at booking and check-in.`}
        actions={addButton}
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-sm">
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch('')}
            placeholder="Search name, phone or reason"
            aria-label="Search the blacklist"
          />
        </div>
        <SegmentedControl
          aria-label="Which entries"
          value={showAll ? 'all' : 'active'}
          onValueChange={(v) => setShowAll(v === 'all')}
          options={[{ value: 'active', label: 'Active' }, { value: 'all', label: 'Include lifted' }]}
        />
      </div>

      {displayed.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ShieldCheck />}
            title={terms.length ? 'No entries match your search' : 'No one is blacklisted'}
            description={terms.length ? 'Try a name, a phone number or part of the reason.' : 'Block a phone number here, or blacklist a resident from their profile.'}
            action={terms.length ? <Button variant="secondary" onClick={() => setSearch('')}>Clear search</Button> : undefined}
          />
        </Card>
      ) : (
        <Card className="divide-y divide-border-muted overflow-hidden p-0">
          <ul className="divide-y divide-border-muted">
            {displayed.map((entry) => {
              const occ  = entry.occupants
              const name = occ ? `${occ.first_name} ${occ.last_name}` : entry.phone ?? 'Unknown number'
              const sev  = sevOf(entry.severity)
              const isExpired = Boolean(entry.expires_at && toISODate(entry.expires_at) < toISODate(new Date()))
              const inactive = !entry.is_active || isExpired

              return (
                <li key={entry.id} className="flex items-start gap-3 px-4 py-4">
                  {occ ? (
                    <Avatar name={name} src={occ.photo_url} size="lg" />
                  ) : (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-text-secondary" aria-hidden="true">
                      <Phone className="size-4" />
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={`font-medium ${inactive ? 'text-text-secondary' : 'text-text-primary'}`}>{name}</p>
                      {entry.is_active && !isExpired && <Badge tone={sev.tone} dot>{sev.label}</Badge>}
                      {!entry.is_active && <Badge tone="neutral" dot>Lifted</Badge>}
                      {entry.is_active && isExpired && <Badge tone="neutral" dot>Expired</Badge>}
                    </div>
                    <p className="text-[13px] text-text-tertiary">
                      {occ ? (occ.phone ?? occ.email ?? 'Resident') : 'Blocked by phone number'}
                    </p>
                    <p className="mt-1.5 max-w-[70ch] text-sm text-text-secondary">{entry.reason}</p>
                    <p className="mt-1.5 text-[13px] text-text-tertiary">
                      Added {formatDate(entry.created_at)}
                      {entry.expires_at ? ` · ${isExpired ? 'Expired' : 'Expires'} ${formatDate(entry.expires_at)}` : ' · No end date'}
                    </p>
                  </div>

                  {entry.is_active && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <IconButton label={`Actions for ${name}`} icon={<MoreHorizontal />} size="sm" className="max-md:size-11" loading={saving === entry.id} />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem icon={<ShieldOff />} onSelect={() => lift(entry, name)}>Lift ban</DropdownMenuItem>
                        <DropdownMenuItem icon={<Trash2 />} tone="danger" onSelect={() => remove(entry, name)}>Delete entry</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent title="Block a phone number" description="For people who aren’t residents. Bookings and check-ins with this number will be flagged.">
          <form onSubmit={addEntry} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Phone number" required>
                <Input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+233 24 000 0000" autoFocus />
              </Field>
              <Field label="Severity">
                <NativeSelect value={severity} onChange={(e) => setSeverity(e.target.value as 'warning' | 'banned')}>
                  <option value="banned">Banned</option>
                  <option value="warning">Warning only</option>
                </NativeSelect>
              </Field>
            </div>
            <Field label="Reason" required>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="What happened" />
            </Field>
            <Field label="Ends on" optional help="Leave empty to keep it in place until you lift it.">
              <DatePicker value={expiresAt} onValueChange={setExpiresAt} clearable />
            </Field>
            {formError && <Alert tone="danger">{formError}</Alert>}
            <DialogFooter>
              <Button variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" variant="danger" loading={adding}>Add to blacklist</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
