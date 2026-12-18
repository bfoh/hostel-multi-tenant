'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, TriangleAlert } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { MoneyInput } from '@/components/ui/money-input'
import { Alert } from '@/components/ui/feedback'
import { Money } from '@/components/ui/money'
import { formatDate } from '@/lib/format'
import { Discrepancy } from './closeout-status'

export function ShiftCloseoutForm({ today }: { today: string }) {
  const router = useRouter()
  const [declaredCash, setDeclaredCash] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setResult(null)

    try {
      const res = await fetch('/api/shift-closeout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          declared_cash: Math.round(parseFloat(declaredCash) * 100), // GHS → pesewas
          shift_date: today,
          notes: notes || undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? 'Couldn’t submit the close-out.')
      setResult(json)
      router.refresh()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const balanced = result && result.discrepancy === 0

  return (
    <section aria-labelledby="closeout-title" className="rounded-lg border border-border bg-surface">
      <div className="border-b border-border-muted px-4 py-3.5 sm:px-5">
        <h2 id="closeout-title" className="text-[15px] font-semibold text-text-primary">Close today’s shift</h2>
        <p className="mt-0.5 text-[13px] text-text-tertiary">{formatDate(today, 'long')}</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-4 sm:p-5">
        <Field
          label="Cash in the drawer"
          required
          help="Count every note and coin. We compare it with the cash payments recorded today once you submit."
        >
          <MoneyInput
            value={declaredCash}
            onChange={(e) => setDeclaredCash(e.target.value)}
            required
            size="lg"
            className="text-lg"
          />
        </Field>

        <Field label="Notes" optional>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Anything the manager should know, e.g. change given twice"
          />
        </Field>

        {error && <Alert tone="danger">{error}</Alert>}

        <div className="flex justify-end">
          <Button type="submit" size="lg" loading={busy} disabled={!declaredCash} className="max-sm:w-full">
            Submit close-out
          </Button>
        </div>
      </form>

      {result && (
        <div className="border-t border-border-muted p-4 sm:p-5" role="status">
          <Alert
            tone={balanced ? 'success' : 'warning'}
            icon={balanced ? <CheckCircle2 /> : <TriangleAlert />}
            title={balanced ? 'The cash matches' : 'The cash doesn’t match'}
          >
            {balanced ? 'Your count agrees with the payments recorded today.' : 'A manager will review this close-out.'}
          </Alert>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-[13px] text-text-tertiary">Recorded cash</dt>
              <dd className="mt-0.5 text-lg font-semibold text-text-primary"><Money value={result.system_cash} /></dd>
            </div>
            <div>
              <dt className="text-[13px] text-text-tertiary">You counted</dt>
              <dd className="mt-0.5 text-lg font-semibold text-text-primary"><Money value={result.declared_cash} /></dd>
            </div>
            <div>
              <dt className="text-[13px] text-text-tertiary">Difference</dt>
              <dd className="mt-0.5 text-lg"><Discrepancy value={result.discrepancy} /></dd>
            </div>
          </dl>
          <p className="mt-3 text-[13px] text-text-secondary">
            {result.payment_count} cash payment{result.payment_count !== 1 ? 's' : ''} recorded today · Digital payments: <Money value={result.system_digital} />
          </p>
        </div>
      )}
    </section>
  )
}
