'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogClose } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'
import { formatDate, formatMoney } from '@/lib/format'

interface Props {
  kind:         'vat_levies' | 'paye' | 'ssnit' | 'corporate'
  period_year:  number
  period_month: number | null
  due_date:     string
  amount_due:   number   // pesewas
  alreadyFiled: boolean
  label:        string
  /** Button look; the page decides which one row gets the primary */
  variant?:     'primary' | 'secondary'
}

/**
 * Records that a return was filed with GRA/SSNIT. Same request as before
 * (/api/accounting/tax/file), now in a dialog instead of an inline form.
 */
export function MarkFiledButton(props: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reference, setReference] = useState('')
  const [notes, setNotes]         = useState('')
  const [busy, setBusy]           = useState(false)
  const [error, setError]         = useState<string | null>(null)

  if (props.alreadyFiled) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-success">
        <CheckCircle2 className="size-4" aria-hidden="true" />
        Filed
      </span>
    )
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      const res = await fetch('/api/accounting/tax/file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind:         props.kind,
          period_year:  props.period_year,
          period_month: props.period_month,
          due_date:     props.due_date,
          amount_due:   props.amount_due,
          reference:    reference.trim() || undefined,
          notes:        notes.trim() || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Couldn’t record the filing (${res.status})`); setBusy(false); return }
      setOpen(false)
      toast.success(`${props.label} marked as filed`)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t record the filing')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setError(null) }}>
      <Button type="button" size="sm" variant={props.variant ?? 'secondary'} onClick={() => setOpen(true)}>
        Mark filed
      </Button>
      <DialogContent
        title={`Mark ${props.label} as filed`}
        description={<>Due {formatDate(props.due_date)} · {formatMoney(props.amount_due)}</>}
        size="sm"
      >
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="GRA receipt or reference" optional help="As shown on the GRA or SSNIT receipt">
            <Input value={reference} onChange={(e) => setReference(e.target.value)} autoComplete="off" />
          </Field>
          <Field label="Notes" optional>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </Field>
          {error && <Alert tone="danger">{error}</Alert>}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">Cancel</Button>
            </DialogClose>
            <Button type="submit" loading={busy}>Record filing</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
