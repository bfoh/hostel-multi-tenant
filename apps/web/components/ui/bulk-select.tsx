'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2, X, CheckSquare } from 'lucide-react'
import { Button } from './button'
import { useConfirm } from './confirm-dialog'

/**
 * Headless bulk-selection hook + a ready-made action bar. Wire any list page:
 *
 *   const bulk = useBulkSelect(items.map(i => i.id))
 *   ...
 *   <BulkActionBar bulk={bulk} resource="occupants" itemNoun="resident" />
 *   ...
 *   {bulk.selectMode && <input type="checkbox" checked={bulk.isSelected(id)}
 *                              onChange={() => bulk.toggle(id)} />}
 */
export function useBulkSelect(allIds: string[]) {
  const [selectMode, setSelectMode] = useState(false)
  const [selected, setSelected]     = useState<Set<string>>(new Set())

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }, [])

  const isSelected = useCallback((id: string) => selected.has(id), [selected])

  const allSelected = allIds.length > 0 && selected.size === allIds.length

  const toggleAll = useCallback(() => {
    setSelected(allSelected ? new Set() : new Set(allIds))
  }, [allSelected, allIds])

  const reset = useCallback(() => {
    setSelectMode(false)
    setSelected(new Set())
  }, [])

  return {
    selectMode, setSelectMode,
    selected, isSelected, toggle, toggleAll, allSelected, reset,
    count: selected.size,
  }
}

export type BulkSelect = ReturnType<typeof useBulkSelect>

export function BulkActionBar({
  bulk,
  resource,
  itemNoun = 'item',
}: {
  bulk:     BulkSelect
  resource: string
  itemNoun?: string
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const [busy, setBusy]   = useState(false)
  const [msg, setMsg]     = useState<string | null>(null)

  async function bulkDelete() {
    if (bulk.count === 0) return
    const noun = `${bulk.count} ${itemNoun}${bulk.count === 1 ? '' : 's'}`
    if (!(await confirm({ title: `Delete ${noun}?`, description: 'This can’t be undone.', confirmLabel: 'Delete', tone: 'danger' }))) return
    setBusy(true); setMsg(null)
    try {
      const res = await fetch('/api/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource, ids: Array.from(bulk.selected) }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setMsg(data.error ?? `Failed (${res.status})`); setBusy(false); return }
      if (data.blocked > 0) {
        setMsg(`${data.deleted} deleted · ${data.blocked} skipped`)
      }
      bulk.reset()
      router.refresh()
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed')
    } finally {
      setBusy(false)
    }
  }

  if (!bulk.selectMode) {
    return (
      <Button variant="secondary" size="sm" leadingIcon={<CheckSquare />} onClick={() => bulk.setSelectMode(true)}>
        Select
      </Button>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2" role="region" aria-label="Bulk actions">
      {bulk.count > 0 && (
        <span className="text-sm font-medium text-text-secondary" aria-live="polite">
          <span className="num">{bulk.count}</span> selected
        </span>
      )}
      <Button variant="secondary" size="sm" onClick={bulk.toggleAll}>
        {bulk.allSelected ? 'Clear all' : 'Select all'}
      </Button>
      <Button variant="danger" size="sm" leadingIcon={<Trash2 />} loading={busy} disabled={bulk.count === 0} onClick={bulkDelete}>
        Delete{bulk.count > 0 ? ` (${bulk.count})` : ''}
      </Button>
      <Button variant="ghost" size="sm" leadingIcon={<X />} onClick={bulk.reset}>
        Cancel
      </Button>
      {msg && <span className="text-[13px] text-warning">{msg}</span>}
    </div>
  )
}
