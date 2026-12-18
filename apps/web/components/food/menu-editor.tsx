'use client'

import { useState } from 'react'
import { ChevronRight, ImageIcon, Plus, Trash2, UtensilsCrossed } from 'lucide-react'
import { PhotoUpload } from './photo-upload'
import { useBulkSelect, BulkActionBar } from '@/components/ui/bulk-select'
import { Button, IconButton } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { SearchInput } from '@/components/ui/filter-bar'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { MoneyInput } from '@/components/ui/money-input'
import { DatePicker } from '@/components/ui/date-picker'
import { Badge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Sheet, SheetContent, SheetFooter } from '@/components/ui/sheet'
import { formatDate } from '@/lib/format'
import { useConfirm } from '@/components/ui/confirm-dialog'

type Availability = 'available' | 'sold_out' | 'hidden'

/** One state from the two stored flags: hidden wins, then sold out. */
function availabilityOf(it: { is_available: boolean; is_sold_out: boolean }): Availability {
  if (!it.is_available) return 'hidden'
  return it.is_sold_out ? 'sold_out' : 'available'
}

const AVAILABILITY: Record<Availability, { label: string; tone: 'success' | 'warning' | 'neutral'; help: string; patch: { is_available: boolean; is_sold_out?: boolean } }> = {
  available: { label: 'Available', tone: 'success', help: 'Shown on the menu and can be ordered.', patch: { is_available: true,  is_sold_out: false } },
  sold_out:  { label: 'Sold out',  tone: 'warning', help: 'Shown on the menu, but can’t be ordered today.', patch: { is_available: true,  is_sold_out: true } },
  hidden:    { label: 'Hidden',    tone: 'neutral', help: 'Not shown on the menu.', patch: { is_available: false } },
}

function AvailabilityBadge({ state, className }: { state: Availability; className?: string }) {
  const a = AVAILABILITY[state]
  return <Badge tone={a.tone} dot className={className}>{a.label}</Badge>
}

function DishThumb({ url }: { url: string | null }) {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border-muted bg-surface-sunken text-text-tertiary">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        <ImageIcon className="size-4" aria-hidden="true" />
      )}
    </span>
  )
}

interface Category { id: string; name: string; sort_order: number; is_active: boolean }
interface Item {
  id:           string
  category_id:  string | null
  name:         string
  description:  string | null
  price_pesewas: number
  photo_url:    string | null
  is_available: boolean
  is_sold_out:  boolean
  publish_date: string | null
  sort_order:   number
}

export function MenuEditor({ initialCategories, initialItems, aside }: {
  initialCategories: Category[]
  initialItems:      Item[]
  /** Extra cards for the side column (e.g. the ordering QR) */
  aside?:            React.ReactNode
}) {
  const confirm = useConfirm()
  const [cats, setCats]   = useState<Category[]>(initialCategories)
  const [items, setItems] = useState<Item[]>(initialItems)
  const [busy, setBusy]   = useState<string | null>(null)
  const [newCat, setNewCat] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const editing = editingId ? items.find(i => i.id === editingId) ?? null : null

  const searchTerms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const categoryNames = new Map(cats.map(category => [category.id, category.name]))
  const visibleItems = items.filter((item) => {
    const haystack = [
      item.name,
      item.description,
      item.category_id ? categoryNames.get(item.category_id) : '',
      AVAILABILITY[availabilityOf(item)].label,
    ].filter(Boolean).join(' ').toLowerCase()
    return searchTerms.every(term => haystack.includes(term))
  })
  const bulk = useBulkSelect(visibleItems.map((i) => i.id))
  // Thumbnails only once the menu has photos; a column of empty placeholders is noise.
  const anyPhotos = items.some((i) => i.photo_url)

  async function readError(res: Response): Promise<string> {
    try {
      const j = await res.json()
      if (typeof j?.error === 'string') return j.error
      if (j?.error) return JSON.stringify(j.error)
      return `${res.status} ${res.statusText}`
    } catch {
      return `${res.status} ${res.statusText}`
    }
  }

  async function addCat() {
    const trimmed = newCat.trim()
    if (!trimmed) return
    setBusy('add-cat'); setError(null)
    try {
      const res = await fetch('/api/menu/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed, sort_order: cats.length }),
      })
      if (!res.ok) {
        setError(`Add category failed: ${await readError(res)}`)
        return
      }
      const j = await res.json().catch(() => ({})) as { id?: string }
      if (!j.id) {
        setError('Add category: server returned no id')
        return
      }
      // Append to local state — `useState(initialCategories)` doesn't re-seed
      // when the server component re-renders, so we have to track new rows
      // ourselves.
      const newRow: Category = {
        id:         j.id,
        name:       trimmed,
        sort_order: cats.length,
        is_active:  true,
      }
      setCats(prev => [...prev, newRow])
      setNewCat('')
    } catch (err) {
      setError(`Add category network error: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setBusy(null)
    }
  }

  async function delCat(id: string) {
    const cat = cats.find(c => c.id === id)
    if (!(await confirm({
      title: `Delete the ${cat?.name ?? ''} category?`,
      description: 'Its items stay on the menu without a category.',
      confirmLabel: 'Delete category',
      tone: 'danger',
    }))) return
    setBusy(`cat-${id}`); setError(null)
    try {
      const res = await fetch(`/api/menu/categories/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        setError(`Delete category failed: ${await readError(res)}`)
        return
      }
      setCats(prev => prev.filter(c => c.id !== id))
      setItems(prev => prev.map(i => i.category_id === id ? { ...i, category_id: null } : i))
    } finally {
      setBusy(null)
    }
  }

  async function patchItem(id: string, body: any) {
    setError(null)
    try {
      const res = await fetch(`/api/menu/items/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        setError(`Update item failed: ${await readError(res)}`)
        return
      }
      setItems(prev => prev.map(i => i.id === id ? { ...i, ...body } : i))
    } catch (err) {
      setError(`Update item network error: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  async function delItem(id: string) {
    const item = items.find(i => i.id === id)
    if (!(await confirm({
      title: `Delete ${item?.name ?? 'this item'}?`,
      description: 'It’s removed from the menu for good. To take it off the menu for now, set it to Hidden instead.',
      confirmLabel: 'Delete item',
      tone: 'danger',
    }))) return
    setBusy(`item-${id}`); setError(null)
    try {
      const res = await fetch(`/api/menu/items/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        setError(`Delete item failed: ${await readError(res)}`)
        return
      }
      setItems(prev => prev.filter(i => i.id !== id))
    } finally {
      setBusy(null)
    }
  }

  function appendItem(it: Item) {
    setItems(prev => [...prev, it])
  }

  // Group the visible items under their category, in category order.
  const groups: { id: string; name: string; items: Item[] }[] = [
    ...cats.map(c => ({ id: c.id, name: c.name, items: visibleItems.filter(i => i.category_id === c.id) })),
    { id: 'none', name: 'No category', items: visibleItems.filter(i => !i.category_id || !categoryNames.has(i.category_id)) },
  ].filter(g => g.items.length > 0)

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-4">
        {error && (
          <Alert tone="danger" action={<Button size="sm" variant="ghost" className="max-md:h-11" onClick={() => setError(null)}>Dismiss</Button>}>
            {error}
          </Alert>
        )}

        <NewItemForm cats={cats} nextSortOrder={items.length} onCreated={appendItem} onError={setError} />

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:max-w-sm">
            <SearchInput
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onClear={() => setSearch('')}
              placeholder="Search dishes"
              aria-label="Search menu items"
            />
          </div>
          {items.length > 0 && <BulkActionBar bulk={bulk} resource="menu_items" itemNoun="item" />}
        </div>

        {visibleItems.length === 0 ? (
          <Card>
            <EmptyState
              icon={<UtensilsCrossed />}
              title={searchTerms.length > 0 ? 'No dishes match your search' : 'Your menu is empty'}
              description={searchTerms.length > 0 ? 'Try another word.' : 'Add your first dish above. Residents can order once it’s marked available.'}
              action={searchTerms.length > 0 ? <Button variant="secondary" onClick={() => setSearch('')}>Clear search</Button> : undefined}
            />
          </Card>
        ) : groups.map(group => (
          <section key={group.id} aria-labelledby={`menu-group-${group.id}`} className="overflow-hidden rounded-lg border border-border bg-surface">
            <h2 id={`menu-group-${group.id}`} className="flex items-center justify-between border-b border-border-muted bg-canvas px-4 py-2.5 text-[15px] font-semibold text-text-primary">
              {group.name}
              <span className="num text-[13px] font-normal text-text-tertiary">{group.items.length} {group.items.length === 1 ? 'dish' : 'dishes'}</span>
            </h2>
            <ul className="divide-y divide-border-muted">
              {group.items.map(it => {
                const state = availabilityOf(it)
                return (
                  <li key={it.id} className="flex items-center">
                    {bulk.selectMode && (
                      <Checkbox
                        className="ml-4"
                        checked={bulk.isSelected(it.id)}
                        onCheckedChange={() => bulk.toggle(it.id)}
                        aria-label={`Select ${it.name}`}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingId(it.id)}
                      aria-label={`Edit ${it.name}`}
                      className="flex min-h-16 min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken focus-visible:outline-offset-[-2px]"
                    >
                      {anyPhotos && <DishThumb url={it.photo_url} />}
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-[15px] font-medium text-text-primary sm:line-clamp-1">{it.name}</span>
                        <span className="mt-0.5 line-clamp-2 text-[13px] text-text-tertiary sm:line-clamp-1">
                          <Money value={it.price_pesewas} className="font-medium text-text-secondary sm:hidden" />
                          <span className="sm:hidden">{' · '}</span>
                          {[it.description, it.publish_date ? `Only on ${formatDate(it.publish_date, 'dayMonth')}` : null].filter(Boolean).join(' · ') || 'Every day'}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-4">
                        <Money value={it.price_pesewas} className="hidden text-sm font-medium text-text-primary sm:inline" />
                        <AvailabilityBadge state={state} className="sm:w-24 sm:justify-center" />
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>

      <aside className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-[calc(var(--header-h)+1.5rem)] xl:self-start">
        <Card>
          <CardHeader>
            <CardTitle as="h2">Categories</CardTitle>
            <CardDescription>Dishes are grouped by these on the order page.</CardDescription>
          </CardHeader>
          <CardContent flush>
            <ul className="divide-y divide-border-muted border-y border-border-muted">
              {cats.map(c => (
                <li key={c.id} className="flex items-center justify-between gap-2 py-1 pl-4 pr-2">
                  <span className="text-sm text-text-primary">{c.name}</span>
                  <IconButton
                    label={`Delete category ${c.name}`}
                    icon={<Trash2 />}
                    size="sm"
                    className="text-text-tertiary hover:text-danger max-md:size-11"
                    loading={busy === `cat-${c.id}`}
                    onClick={() => delCat(c.id)}
                  />
                </li>
              ))}
              {cats.length === 0 && (
                <li className="px-4 py-4 text-sm text-text-tertiary">No categories yet.</li>
              )}
            </ul>
            <form
              className="flex items-center gap-2 p-4"
              onSubmit={e => { e.preventDefault(); addCat() }}
            >
              <Input aria-label="New category name" value={newCat} onChange={e => setNewCat(e.target.value)} placeholder="e.g. Snacks" />
              <Button type="submit" variant="secondary" leadingIcon={<Plus />} loading={busy === 'add-cat'} disabled={!newCat.trim()}>Add</Button>
            </form>
          </CardContent>
        </Card>
        {aside}
      </aside>

      <Sheet open={!!editing} onOpenChange={(open) => { if (!open) setEditingId(null) }}>
        {editing && (
          <SheetContent side="responsive" title="Edit dish" description="Changes save as you go." bare>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
              {error && <Alert tone="danger" className="mb-4">{error}</Alert>}
              <DishEditor
                key={editing.id}
                item={editing}
                cats={cats}
                onPatch={(body) => patchItem(editing.id, body)}
                onPhoto={(url) => setItems(prev => prev.map(i => i.id === editing.id ? { ...i, photo_url: url } : i))}
              />
            </div>
            <SheetFooter className="sm:justify-between">
              <Button
                variant="danger-ghost"
                leadingIcon={<Trash2 />}
                loading={busy === `item-${editing.id}`}
                onClick={() => delItem(editing.id)}
              >
                Delete dish
              </Button>
              <Button onClick={() => setEditingId(null)}>Done</Button>
            </SheetFooter>
          </SheetContent>
        )}
      </Sheet>
    </div>
  )
}

function DishEditor({ item, cats, onPatch, onPhoto }: {
  item:    Item
  cats:    Category[]
  onPatch: (body: Partial<Item>) => void
  onPhoto: (url: string) => void
}) {
  const state = availabilityOf(item)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <PhotoUpload itemId={item.id} itemName={item.name} currentUrl={item.photo_url} onUploaded={onPhoto} />
        <p className="text-[13px] text-text-secondary">A clear photo helps residents choose. Square images work best.</p>
      </div>

      <Field label="Name">
        <Input
          defaultValue={item.name}
          onBlur={e => { const v = e.target.value.trim(); if (v && v !== item.name) onPatch({ name: v }) }}
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Price">
          <MoneyInput
            defaultValue={(item.price_pesewas / 100).toFixed(2)}
            onBlur={e => {
              const cents = Math.round(parseFloat(e.target.value || '0') * 100)
              if (cents > 0 && cents !== item.price_pesewas) onPatch({ price_pesewas: cents })
            }}
          />
        </Field>
        <Field label="Category">
          <NativeSelect
            value={item.category_id ?? ''}
            onChange={e => onPatch({ category_id: e.target.value || null })}
          >
            <option value="">No category</option>
            {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NativeSelect>
        </Field>
      </div>

      <div className="flex flex-col gap-1.5">
        <span id={`avail-${item.id}`} className="text-sm font-medium text-text-primary">Availability</span>
        <SegmentedControl
          aria-label="Availability"
          className="w-full [&>button]:flex-1"
          value={state}
          onValueChange={v => { if (v !== state) onPatch(AVAILABILITY[v as Availability].patch) }}
          options={(Object.keys(AVAILABILITY) as Availability[]).map(k => ({ value: k, label: AVAILABILITY[k].label }))}
        />
        <p className="text-[13px] text-text-tertiary">{AVAILABILITY[state].help}</p>
      </div>

      <Field label="Only on this day" optional help="Leave empty to offer it every day.">
        <DatePicker
          placeholder="Every day"
          clearable
          value={item.publish_date ?? ''}
          onValueChange={v => onPatch({ publish_date: v || null })}
        />
      </Field>
    </div>
  )
}

function NewItemForm({ cats, nextSortOrder, onCreated, onError }: {
  cats:           Category[]
  nextSortOrder:  number
  onCreated:      (item: Item) => void
  onError:        (msg: string) => void
}) {
  const [name,  setName]  = useState('')
  const [price, setPrice] = useState('')
  const [cat,   setCat]   = useState<string>('')
  const [busy,  setBusy]  = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const trimmedName = name.trim()
    const cents = Math.round(parseFloat(price || '0') * 100)
    if (!trimmedName) { onError('Item name is required'); return }
    if (cents <= 0)   { onError('Price must be greater than 0'); return }

    setBusy(true)
    try {
      const res = await fetch('/api/menu/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name:          trimmedName,
          price_pesewas: cents,
          category_id:   cat || null,
          is_available:  true,
        }),
      })
      if (!res.ok) {
        let msg: string
        try {
          const j = await res.json()
          msg = typeof j?.error === 'string' ? j.error : JSON.stringify(j?.error ?? `${res.status} ${res.statusText}`)
        } catch {
          msg = `${res.status} ${res.statusText}`
        }
        onError(`Add item failed: ${msg}`)
        return
      }
      const j = await res.json().catch(() => ({})) as { id?: string }
      if (!j.id) {
        onError('Add item: server returned no id')
        return
      }
      onCreated({
        id:            j.id,
        category_id:   cat || null,
        name:          trimmedName,
        description:   null,
        price_pesewas: cents,
        photo_url:     null,
        is_available:  true,
        is_sold_out:   false,
        publish_date:  null,
        sort_order:    nextSortOrder,
      })
      setName(''); setPrice('')
    } catch (err) {
      onError(`Add item network error: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <Field label="New dish" className="sm:flex-1">
          <Input placeholder="e.g. Jollof rice with chicken" value={name} onChange={e => setName(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
          <Field label="Price" className="sm:w-32">
            <MoneyInput value={price} onChange={e => setPrice(e.target.value)} />
          </Field>
          <Field label="Category" className="sm:w-44">
            <NativeSelect value={cat} onChange={e => setCat(e.target.value)}>
              <option value="">No category</option>
              {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </Field>
        </div>
        <Button type="submit" leadingIcon={<Plus />} loading={busy} disabled={!name.trim() || !price.trim()}>
          Add dish
        </Button>
      </form>
    </Card>
  )
}
