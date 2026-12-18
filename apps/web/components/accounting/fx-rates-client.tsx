'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Banknote, Plus, Trash2 } from 'lucide-react'

import { COMMON_FOREIGN_CURRENCIES } from '@/lib/currencies'
import type { FxRate } from '@/lib/data/fx'
import { formatDate } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogClose } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, InputGroup } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { DatePicker } from '@/components/ui/date-picker'
import { Card } from '@/components/ui/card'
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { RowMenu } from '@/components/accounting/row-menu'

const sentence = (s: string | null) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '—')

/** "Add rate" button and dialog. Same request as before (POST /api/accounting/fx-rates). */
export function FxAddRateButton() {
  const router = useRouter()
  const today = new Date().toISOString().slice(0, 10)

  const [open, setOpen]             = useState(false)
  const [code, setCode]             = useState<string>('USD')
  const [customCode, setCustomCode] = useState('')
  const [rate, setRate]             = useState('')
  const [asOf, setAsOf]             = useState(today)
  const [source, setSource]         = useState('')
  const [notes, setNotes]           = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError]           = useState<string | null>(null)

  const finalCode = code === 'custom' ? customCode.trim().toUpperCase() : code

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const num = parseFloat(rate)
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter a rate above 0')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/accounting/fx-rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currency_code: finalCode,
          rate_to_base:  num,
          as_of_date:    asOf,
          source:        source.trim() || undefined,
          notes:         notes.trim() || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Couldn’t save the rate (${res.status})`); setSubmitting(false); return }
      setOpen(false)
      setRate(''); setCustomCode(''); setSource(''); setNotes('')
      toast.success(`${finalCode} rate saved`)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save the rate')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setError(null) }}>
      <Button type="button" leadingIcon={<Plus />} onClick={() => setOpen(true)}>Add rate</Button>
      <DialogContent title="Add exchange rate" description="How many cedis one unit of the currency was worth on the day.">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Currency" required>
              <Select
                value={code}
                onValueChange={setCode}
                options={[...COMMON_FOREIGN_CURRENCIES.map((c) => ({ value: c, label: c })), { value: 'custom', label: 'Other…' }]}
              />
            </Field>
            {code === 'custom' && (
              <Field label="Currency code" required help="Three letters, like CAD">
                <Input value={customCode} onChange={(e) => setCustomCode(e.target.value)} maxLength={4} className="uppercase" autoComplete="off" />
              </Field>
            )}
            <Field label={`Value of 1 ${finalCode || 'unit'}`} required>
              <InputGroup prefix="GH₵">
                <Input
                  type="number"
                  step="0.0001"
                  min="0.0001"
                  inputMode="decimal"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  required
                  className="num text-right"
                />
              </InputGroup>
            </Field>
            <Field label="Date" required>
              <DatePicker value={asOf} max={today} onValueChange={(v) => v && setAsOf(v)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Source" optional help="For example Bank of Ghana or your bank">
              <Input value={source} onChange={(e) => setSource(e.target.value)} />
            </Field>
            <Field label="Notes" optional>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </div>
          {error && <Alert tone="danger">{error}</Alert>}
          <DialogFooter>
            <DialogClose asChild><Button type="button" variant="secondary">Cancel</Button></DialogClose>
            <Button type="submit" loading={submitting}>Save rate</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function FxRatesClient({ initialRates }: { initialRates: FxRate[] }) {
  const router = useRouter()
  const confirm = useConfirm()
  const [deletingId, setDeletingId] = useState<string | null>(null)

  async function remove(r: FxRate) {
    if (!(await confirm({
      title: `Delete the ${r.currency_code} rate for ${formatDate(r.as_of_date)}?`,
      description: 'Revaluations already posted keep the rate they used.',
      confirmLabel: 'Delete rate',
      tone: 'danger',
    }))) return
    setDeletingId(r.id)
    try {
      const res = await fetch(`/api/accounting/fx-rates?id=${r.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        toast.error('Couldn’t delete the rate', data.error ?? `Error ${res.status}`)
        return
      }
      toast.success('Rate deleted')
      router.refresh()
    } finally {
      setDeletingId(null)
    }
  }

  if (initialRates.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<Banknote />}
          title="No exchange rates yet"
          description="Add a rate for each foreign currency you bill or pay in, so amounts can be shown in cedis."
          action={<FxAddRateButton />}
        />
      </Card>
    )
  }

  const rate = (r: FxRate) => `GH₵${r.rate_to_base.toFixed(4)}`

  return (
    <section aria-labelledby="fx-history" className="flex flex-col gap-3">
      <h2 id="fx-history" className="px-1 text-base font-semibold text-text-primary">All rates</h2>

      <Card className="hidden overflow-hidden md:block">
        <Table caption="Exchange rates">
          <THead>
            <TR>
              <TH>Currency</TH>
              <TH align="right">Value of 1 unit</TH>
              <TH>Date</TH>
              <TH>Source</TH>
              <TH>Notes</TH>
              <TH><span className="sr-only">Actions</span></TH>
            </TR>
          </THead>
          <TBody>
            {initialRates.map((r) => (
              <TR key={r.id}>
                <TD className="font-medium">{r.currency_code}</TD>
                <TD align="right">{rate(r)}</TD>
                <TD className="num whitespace-nowrap" muted>{formatDate(r.as_of_date)}</TD>
                <TD muted>{sentence(r.source)}</TD>
                <TD muted className="max-w-xs truncate">{r.notes ?? ''}</TD>
                <TD actions>
                  <RowMenu
                    label={`Actions for ${r.currency_code} rate of ${formatDate(r.as_of_date)}`}
                    busy={deletingId === r.id}
                    items={[{ label: 'Delete rate…', icon: <Trash2 />, tone: 'danger', onSelect: () => remove(r) }]}
                  />
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>

      <div className="md:hidden">
        <ListGroup>
          {initialRates.map((r) => (
            <ListRow
              key={r.id}
              title={r.currency_code}
              subtitle={`${formatDate(r.as_of_date)} · ${sentence(r.source)}`}
              trailing={rate(r)}
              control={
                <RowMenu
                  label={`Actions for ${r.currency_code} rate of ${formatDate(r.as_of_date)}`}
                  busy={deletingId === r.id}
                  items={[{ label: 'Delete rate…', icon: <Trash2 />, tone: 'danger', onSelect: () => remove(r) }]}
                />
              }
            />
          ))}
        </ListGroup>
      </div>
    </section>
  )
}
