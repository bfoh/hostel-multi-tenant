'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Wallet } from 'lucide-react'

import type { BillStatus } from '@/lib/data/ap'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { MoneyInput } from '@/components/ui/money-input'
import { DatePicker } from '@/components/ui/date-picker'
import { FormGrid } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/feedback'
import { Money } from '@/components/ui/money'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { formatMoney, toISODate } from '@/lib/format'
import { methodLabel } from '@/components/accounting/ledger-labels'

const METHODS = ['cash','bank_transfer','momo','card','cheque'] as const

/** "Next step" card on a bill: approve a draft, or record a payment. */
export function BillActionsPanel({
  billId,
  status,
  outstanding,
}: {
  billId:      string
  status:      BillStatus
  outstanding: number
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const today = toISODate(new Date())

  const [approving, setApproving]     = useState(false)
  const [paying, setPaying]           = useState(false)
  const [showPayForm, setShowPayForm] = useState(false)
  const [amount, setAmount]           = useState((outstanding / 100).toFixed(2))
  const [paidAt, setPaidAt]           = useState(today)
  const [method, setMethod]           = useState<typeof METHODS[number]>('bank_transfer')
  const [reference, setReference]     = useState('')
  const [notes, setNotes]             = useState('')
  const [error, setError]             = useState<string | null>(null)

  async function approve() {
    const ok = await confirm({
      title: 'Approve this bill?',
      description: `${formatMoney(outstanding)} is added to your books as money you owe. You can then record the payment.`,
      confirmLabel: 'Approve bill',
    })
    if (!ok) return
    setApproving(true); setError(null)
    try {
      const res = await fetch(`/api/accounting/ap/bills/${billId}/approve`, { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Failed (${res.status})`); setApproving(false); return }
      toast.success('Bill approved')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
      setApproving(false)
    }
  }

  async function pay(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const amtNum = parseFloat(amount)
    if (!Number.isFinite(amtNum) || amtNum <= 0) { setError('Enter an amount above zero'); return }
    const cents = Math.round(amtNum * 100)
    if (cents > outstanding) { setError(`That is more than the ${formatMoney(outstanding)} still owed`); return }

    setPaying(true)
    try {
      const res = await fetch(`/api/accounting/ap/bills/${billId}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount:         cents,
          paid_at:        paidAt,
          payment_method: method,
          reference:      reference.trim() || undefined,
          notes:          notes.trim() || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Failed (${res.status})`); setPaying(false); return }
      toast.success('Payment recorded')
      router.refresh()
      setShowPayForm(false)
      setPaying(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
      setPaying(false)
    }
  }

  const canPay = (status === 'approved' || status === 'partial') && outstanding > 0

  return (
    <Card className="self-start">
      <CardHeader><CardTitle as="h2">Next step</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-4">
        {status !== 'cancelled' && (
          <div>
            <p className="text-[13px] text-text-secondary">Still to pay</p>
            <p className="mt-0.5 text-2xl font-semibold tracking-[-0.015em] text-text-primary"><Money value={outstanding} /></p>
          </div>
        )}

        {status === 'draft' && (
          <>
            <p className="text-sm text-text-secondary">This bill is a draft. Approve it to add it to your books as money owed.</p>
            <Button block leadingIcon={<CheckCircle2 />} onClick={approve} loading={approving}>Approve bill</Button>
          </>
        )}

        {canPay && (
          <>
            <p className="text-sm text-text-secondary">Record each payment as you make it. Part payments are fine.</p>
            <Button block leadingIcon={<Wallet />} onClick={() => { setError(null); setShowPayForm(true) }}>Record payment</Button>
          </>
        )}

        {status === 'paid' && (
          <p className="inline-flex items-center gap-2 text-sm font-medium text-success">
            <CheckCircle2 className="size-4" aria-hidden="true" /> Paid in full
          </p>
        )}

        {status === 'cancelled' && (
          <p className="text-sm text-text-secondary">This bill was cancelled. There is nothing more to do.</p>
        )}

        {error && !showPayForm && <Alert tone="danger">{error}</Alert>}
      </CardContent>

      <Dialog open={showPayForm} onOpenChange={(o) => { if (!paying) setShowPayForm(o) }}>
        <DialogContent title="Record a payment" description={`${formatMoney(outstanding)} is still owed on this bill.`}>
          <form id="bill-pay-form" onSubmit={pay} className="flex flex-col gap-4">
            <FormGrid>
              <Field label="Amount" required>
                <MoneyInput value={amount} onChange={(e) => setAmount(e.target.value)} required />
              </Field>
              <Field label="Paid on" required>
                <DatePicker value={paidAt} onValueChange={setPaidAt} max={today} required />
              </Field>
              <Field label="Paid by">
                <NativeSelect value={method} onChange={(e) => setMethod(e.target.value as typeof METHODS[number])}>
                  {METHODS.map((m) => (
                    <option key={m} value={m}>{methodLabel(m)}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Reference" optional help="Cheque number or mobile money transaction ID.">
                <Input value={reference} onChange={(e) => setReference(e.target.value)} />
              </Field>
            </FormGrid>
            <Field label="Notes" optional>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
            </Field>
            {error && <Alert tone="danger">{error}</Alert>}
          </form>
          <DialogFooter>
            <Button variant="secondary" onClick={() => { setShowPayForm(false); setError(null) }} disabled={paying}>Cancel</Button>
            <Button type="submit" form="bill-pay-form" loading={paying}>Record payment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
