'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MoreHorizontal, RotateCcw, Ban } from 'lucide-react'
import { IconButton, Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'
import { toISODate } from '@/lib/format'

/**
 * Row menu for a journal entry: Reverse (post a correcting entry) or
 * Void (same-day mistake). Same API call and payload as before.
 */
export function VoidEntryButton({ entryId, isVoided, label }: { entryId: string; isVoided: boolean; label?: string }) {
  const router = useRouter()
  const [mode, setMode] = useState<'void' | 'reverse' | null>(null)
  const [reason, setReason] = useState('')
  const [reverseDate, setReverseDate] = useState(toISODate(new Date()))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (isVoided) return null

  async function submit() {
    if (!mode) return
    setBusy(true); setError(null)
    try {
      const res = await fetch(`/api/accounting/journal/${entryId}/void`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reverse: mode === 'reverse',
          reason:  reason.trim() || undefined,
          reverse_date: mode === 'reverse' ? reverseDate : undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Failed (${res.status})`); setBusy(false); return }
      toast.success(mode === 'reverse' ? 'Reversing entry posted' : 'Entry voided')
      setMode(null)
      setReason('')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton label={`Actions for ${label ?? 'entry'}`} icon={<MoreHorizontal />} size="sm" variant="ghost" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem icon={<RotateCcw />} onSelect={() => { setError(null); setMode('reverse') }}>
            Reverse entry…
          </DropdownMenuItem>
          <DropdownMenuItem icon={<Ban />} tone="danger" onSelect={() => { setError(null); setMode('void') }}>
            Void entry…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={mode !== null} onOpenChange={(o) => { if (!o && !busy) setMode(null) }}>
        <DialogContent
          size="sm"
          title={mode === 'reverse' ? 'Reverse this entry?' : 'Void this entry?'}
          description={
            mode === 'reverse'
              ? 'The original stays as it is. A new entry with debits and credits swapped is posted on the date you choose. Use this when the entry is already in a report or a closed month.'
              : 'The entry is marked void where it stands. Use this only for a clear mistake made today.'
          }
        >
          <div className="flex flex-col gap-4">
            {mode === 'reverse' && (
              <Field label="Reversal date">
                <DatePicker value={reverseDate} onValueChange={setReverseDate} />
              </Field>
            )}
            <Field label="Reason" optional>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            {error && <Alert tone="danger">{error}</Alert>}
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setMode(null)} disabled={busy}>Cancel</Button>
            <Button variant={mode === 'void' ? 'danger' : 'primary'} onClick={submit} loading={busy}>
              {mode === 'reverse' ? 'Post reversal' : 'Void entry'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
