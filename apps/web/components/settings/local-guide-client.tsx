'use client'

import { useState } from 'react'
import { Plus, Trash2, MoreHorizontal, UtensilsCrossed, Landmark, Car, ShoppingBag, Siren, MapPin, ExternalLink } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { FormGrid } from '@/components/ui/form-layout'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { EmptyState, Alert } from '@/components/ui/feedback'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

interface GuideEntry {
  id: string
  category: string
  name: string
  note: string | null
  distance: string | null
  link: string | null
}

const CAT_CONFIG: Record<string, { label: string; plural: string; icon: React.ElementType }> = {
  restaurant: { label: 'Restaurant',  plural: 'Places to eat', icon: UtensilsCrossed },
  attraction: { label: 'Attraction',  plural: 'Things to see', icon: Landmark },
  transport:  { label: 'Transport',   plural: 'Getting around', icon: Car },
  shopping:   { label: 'Shopping',    plural: 'Shopping', icon: ShoppingBag },
  emergency:  { label: 'Emergency',   plural: 'Emergency', icon: Siren },
  other:      { label: 'Other',       plural: 'Other places', icon: MapPin },
}

export function LocalGuideClient({ initialEntries }: { initialEntries: GuideEntry[] }) {
  const confirm = useConfirm()
  const [entries, setEntries] = useState(initialEntries)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [category, setCategory] = useState('restaurant')
  const [name, setName]         = useState('')
  const [note, setNote]         = useState('')
  const [distance, setDistance] = useState('')
  const [link, setLink]         = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setError(null)
    try {
      const res = await fetch('/api/settings/local-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, name, note: note || null, distance: distance || null, link: link || null }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setEntries((prev) => [...prev, data])
      setShowForm(false)
      toast.success('Place added', name)
      setCategory('restaurant'); setName(''); setNote(''); setDistance(''); setLink('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  async function remove(entry: GuideEntry) {
    if (!(await confirm({ title: `Remove ${entry.name}?`, description: 'Guests will no longer see it in their local guide.', confirmLabel: 'Remove', tone: 'danger' }))) return
    setDeletingId(entry.id)
    await fetch(`/api/settings/local-guide/${entry.id}`, { method: 'DELETE' })
    setEntries((prev) => prev.filter((e) => e.id !== entry.id))
    setDeletingId(null)
  }

  const groups = Object.keys(CAT_CONFIG)
    .map((key) => ({ key, items: entries.filter((e) => (CAT_CONFIG[e.category] ? e.category : 'other') === key) }))
    .filter((g) => g.items.length > 0)

  const addButton = <Button leadingIcon={<Plus />} onClick={() => { setError(null); setShowForm(true) }}>Add place</Button>

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        title="Local guide"
        description="Restaurants, sights and useful numbers. Guests see them in the Local guide tab of their portal during their stay."
        actions={addButton}
      />

      {entries.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<MapPin />}
            title="No places yet"
            description="Add the places you'd recommend to a friend: where to eat, how to get around, and who to call in an emergency."
            action={addButton}
          />
        </div>
      ) : (
        groups.map((g) => {
          const cfg = CAT_CONFIG[g.key]
          const Icon = cfg.icon
          return (
            <section key={g.key} aria-label={cfg.plural} className="flex flex-col gap-2">
              <h2 className="flex items-center gap-2 px-1 text-[13px] font-semibold text-text-secondary">
                <Icon className="size-4 text-text-tertiary" aria-hidden="true" />
                {cfg.plural}
                <span className="font-normal text-text-tertiary">· {g.items.length}</span>
              </h2>
              <ul className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
                {g.items.map((entry) => (
                  <li key={entry.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-text-primary">{entry.name}</p>
                      {(entry.distance || entry.link) && (
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-text-secondary">
                          {entry.distance && <span>{entry.distance}</span>}
                          {entry.distance && entry.link && <span aria-hidden="true">·</span>}
                          {entry.link && (
                            <a href={entry.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-text underline-offset-4 hover:underline">
                              Website <ExternalLink className="size-3" aria-hidden="true" />
                            </a>
                          )}
                        </p>
                      )}
                      {entry.note && <p className="mt-1 text-sm text-text-secondary">{entry.note}</p>}
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <IconButton label={`Actions for ${entry.name}`} icon={<MoreHorizontal />} size="sm" variant="ghost" loading={deletingId === entry.id} className="-mr-1" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem icon={<Trash2 />} tone="danger" onSelect={() => remove(entry)}>
                          Remove from guide…
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </li>
                ))}
              </ul>
            </section>
          )
        })
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent title="Add a place" description="Guests see this in their portal while they stay.">
          <form onSubmit={submit} className="flex flex-col gap-4">
            <FormGrid>
              <Field label="Category">
                <NativeSelect value={category} onChange={(e) => setCategory(e.target.value)}>
                  {Object.entries(CAT_CONFIG).map(([v, c]) => (
                    <option key={v} value={v}>{c.label}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Name" required>
                <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={150} placeholder="Papaye Restaurant" />
              </Field>
              <Field label="Distance or directions" optional>
                <Input value={distance} onChange={(e) => setDistance(e.target.value)} maxLength={60} placeholder="5 min walk" />
              </Field>
              <Field label="Website or map link" optional>
                <Input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
              </Field>
            </FormGrid>
            <Field label="Note" optional>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} placeholder="Anything guests should know" />
            </Field>
            {error && <Alert tone="danger">{error}</Alert>}
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Add place</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
