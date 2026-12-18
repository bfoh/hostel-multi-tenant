'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarClock, CheckCircle2, Clock, AlertCircle, Minus, Link2, Copy, Check, MoreHorizontal } from 'lucide-react'
import { formatMoney, formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { PAYMENT_METHOD_OPTIONS as PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from '@/lib/payments/methods'
import { Button, IconButton } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/ui/badge'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { Alert, Progress } from '@/components/ui/feedback'
import { Money } from '@/components/ui/money'

interface Installment {
  id: string
  plan_id: string
  installment_number: number
  amount: number
  due_date: string
  status: 'pending' | 'paid' | 'overdue' | 'waived'
  paid_at: string | null
  payment_method: string | null
  reference: string | null
}

interface Plan {
  id: string
  name: string
  total_amount: number
  installments_count: number
  payment_plan_installments: Installment[]
}

const STATUS_CONFIG = {
  pending:  { label: 'Upcoming', icon: Clock,         color: 'text-text-tertiary',   bg: 'bg-surface-sunken' },
  paid:     { label: 'Paid',     icon: CheckCircle2,  color: 'text-success',         bg: 'bg-success-subtle' },
  overdue:  { label: 'Overdue',  icon: AlertCircle,   color: 'text-danger',          bg: 'bg-danger-subtle' },
  waived:   { label: 'Waived',   icon: Minus,         color: 'text-text-tertiary',   bg: 'bg-surface-sunken' },
}

export function PaymentPlanCard({
  bookingId,
  balance,
  initialPlan,
  paystackEnabled = false,
}: {
  bookingId: string
  balance: number
  initialPlan: Plan | null
  paystackEnabled?: boolean
}) {
  const router = useRouter()
  const [plan, setPlan]           = useState<Plan | null>(initialPlan)
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating]   = useState(false)
  const [markingId, setMarkingId] = useState<string | null>(null)
  const [error, setError]         = useState<string | null>(null)
  const [linkingId, setLinkingId] = useState<string | null>(null)
  const [payLinks, setPayLinks]   = useState<Record<string, string>>({})
  const [copiedId, setCopiedId]   = useState<string | null>(null)

  async function generatePayLink(installmentId: string, planId: string) {
    setLinkingId(installmentId); setError(null)
    try {
      const res = await fetch(`/api/plans/${planId}/installments/${installmentId}/pay-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ send_sms: true }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setPayLinks((m) => ({ ...m, [installmentId]: data.authorization_url }))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setLinkingId(null)
    }
  }

  async function copyLink(installmentId: string) {
    const url = payLinks[installmentId]
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopiedId(installmentId)
      setTimeout(() => setCopiedId(null), 2000)
    } catch { /* clipboard unavailable */ }
  }

  // Create form state
  const [count, setCount]       = useState(3)
  const [interval, setInterval] = useState(30)
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10))
  const [method, setMethod]     = useState('cash')
  const [ref, setRef]           = useState('')

  async function createPlan() {
    setCreating(true)
    setError(null)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/plans`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ installments_count: count, interval_days: interval, start_date: startDate }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to create plan')
      setShowCreate(false)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setCreating(false)
    }
  }

  async function markInstallment(installmentId: string, planId: string, newStatus: string) {
    setMarkingId(installmentId)
    setError(null)
    try {
      const res = await fetch(`/api/plans/${planId}/installments/${installmentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          payment_method: newStatus === 'paid' ? method : undefined,
          reference: newStatus === 'paid' ? ref : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setMarkingId(null)
    }
  }

  const today = new Date().toISOString().slice(0, 10)

  if (!plan) {
    if (!showCreate) {
      return (
        <Card>
          <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-text-tertiary">
              <CalendarClock className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-text-primary">No payment plan</p>
              <p className="text-[13px] text-text-tertiary">
                {balance > 0 ? 'Split the balance into scheduled instalments.' : 'Nothing left to split.'}
              </p>
            </div>
            {balance > 0 && (
              <Button variant="secondary" size="sm" className="max-md:h-11" onClick={() => setShowCreate(true)}>
                Set up
              </Button>
            )}
          </div>
        </Card>
      )
    }
    return (
      <Card>
        <CardHeader>
          <CardTitle as="h2">Set up a payment plan</CardTitle>
          <CardDescription>
            Splits the <span className="num text-text-secondary">{formatMoney(balance)}</span> balance into equal instalments.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Instalments">
              <NativeSelect value={count} onChange={(e) => setCount(Number(e.target.value))}>
                {[2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Every">
              <NativeSelect value={interval} onChange={(e) => setInterval(Number(e.target.value))}>
                <option value={7}>Week</option>
                <option value={14}>2 weeks</option>
                <option value={30}>Month (30 days)</option>
                <option value={60}>2 months (60 days)</option>
              </NativeSelect>
            </Field>
            <Field label="First due">
              <Input type="date" value={startDate} min={today} onChange={(e) => setStartDate(e.target.value)} />
            </Field>
          </div>
          <p className="rounded-md bg-surface-sunken px-3 py-2.5 text-[13px] text-text-secondary">
            {count} payments of <span className="num font-medium text-text-primary">{formatMoney(balance / count)}</span>,
            {' '}{interval} days apart, from {formatDate(startDate)}.
          </p>
          {error && <Alert tone="danger">{error}</Alert>}
        </CardContent>
        <CardFooter className="justify-end">
          <Button variant="secondary" size="sm" className="max-md:h-11" onClick={() => setShowCreate(false)} disabled={creating}>
            Cancel
          </Button>
          <Button size="sm" className="max-md:h-11" onClick={createPlan} loading={creating}>
            Create plan
          </Button>
        </CardFooter>
      </Card>
    )
  }

  const installments = [...(plan.payment_plan_installments ?? [])].sort(
    (a, b) => a.installment_number - b.installment_number
  )
  const paid  = installments.filter((i) => i.status === 'paid').length
  const total = installments.length
  const hasOpen = installments.some((i) => i.status !== 'paid' && i.status !== 'waived')

  return (
    <Card className="overflow-hidden">
      <CardHeader actions={<span className="num text-[13px] text-text-tertiary">{paid} of {total} paid</span>}>
        <CardTitle as="h2">Payment plan</CardTitle>
        <CardDescription>{plan.name}</CardDescription>
      </CardHeader>
      <div className="px-4 pt-3 sm:px-5">
        <Progress value={total > 0 ? (paid / total) * 100 : 0} size="sm" />
      </div>

      <ul role="list" className="mt-3 divide-y divide-border-muted border-t border-border-muted">
        {installments.map((ins) => {
          const isOverdue = ins.status === 'pending' && ins.due_date < today
          const actualStatus = isOverdue ? 'overdue' : ins.status
          const actualCfg = STATUS_CONFIG[actualStatus]
          const ActualIcon = actualCfg.icon
          const loading = markingId === ins.id
          const open = ins.status !== 'paid' && ins.status !== 'waived'
          const method = ins.payment_method
            ? PAYMENT_METHOD_LABEL[ins.payment_method as keyof typeof PAYMENT_METHOD_LABEL] ?? ins.payment_method.replace(/_/g, ' ')
            : null

          return (
            <li key={ins.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-5">
              <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full', actualCfg.bg)}>
                <ActualIcon className={cn('size-4', actualCfg.color)} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-text-primary">
                  Instalment {ins.installment_number}
                  <span className="text-text-tertiary"> · </span>
                  <Money value={ins.amount} />
                </p>
                <p className={cn('text-[13px]', isOverdue ? 'text-danger' : 'text-text-tertiary')}>
                  {ins.paid_at
                    ? `Paid ${formatDate(ins.paid_at)}${method ? ` · ${method}` : ''}`
                    : `${isOverdue ? 'Was due' : 'Due'} ${formatDate(ins.due_date)}`}
                </p>
              </div>
              {open ? (
                // One button style. On phone only "Mark paid" shows; Pay link and Waive sit in "⋯".
                <div className="flex w-full shrink-0 items-center gap-2 pl-11 sm:w-auto sm:pl-0">
                  {paystackEnabled && !payLinks[ins.id] && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="hidden sm:inline-flex"
                      loading={linkingId === ins.id}
                      onClick={() => generatePayLink(ins.id, plan.id)}
                      leadingIcon={<Link2 aria-hidden="true" />}
                      title="Create a Paystack pay link"
                    >
                      Pay link
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    className="hidden sm:inline-flex"
                    disabled={loading}
                    onClick={() => markInstallment(ins.id, plan.id, 'waived')}
                    leadingIcon={<Minus aria-hidden="true" />}
                  >
                    Waive
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1 max-md:h-11 sm:flex-none"
                    loading={loading}
                    onClick={() => markInstallment(ins.id, plan.id, 'paid')}
                    leadingIcon={<Check aria-hidden="true" />}
                  >
                    Mark paid
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <IconButton
                        variant="secondary"
                        className="shrink-0 sm:hidden"
                        label={`More actions for instalment ${ins.installment_number}`}
                        icon={<MoreHorizontal />}
                        disabled={loading || linkingId === ins.id}
                      />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {paystackEnabled && !payLinks[ins.id] && (
                        <DropdownMenuItem icon={<Link2 />} onSelect={() => generatePayLink(ins.id, plan.id)}>
                          Create pay link
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem icon={<Minus />} onSelect={() => markInstallment(ins.id, plan.id, 'waived')}>
                        Waive instalment
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ) : (
                <StatusBadge status={ins.status} size="sm" label={actualCfg.label} />
              )}
            </li>
          )
        })}
      </ul>

      {hasOpen && (
        <div className="grid gap-3 border-t border-border-muted bg-surface-raised px-4 py-3 sm:grid-cols-[auto_1fr_1fr] sm:items-center sm:px-5">
          <p className="text-[13px] text-text-secondary">When marking paid</p>
          <Field label="Method" hideLabel>
            <NativeSelect size="sm" value={method} onChange={(e) => setMethod(e.target.value)}>
              {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Reference" hideLabel>
            <Input size="sm" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Reference (optional)" />
          </Field>
        </div>
      )}

      {error && (
        <div className="px-4 pb-4 sm:px-5">
          <Alert tone="danger">{error}</Alert>
        </div>
      )}

      {Object.keys(payLinks).length > 0 && (
        <div className="space-y-2 border-t border-border-muted px-4 py-3 sm:px-5">
          <p className="text-[13px] font-medium text-text-primary">Pay links ready · sent to the guest by text</p>
          {Object.entries(payLinks).map(([insId, url]) => {
            const ins = installments.find((i) => i.id === insId)
            return (
              <div key={insId} className="flex items-center gap-2">
                <span className="shrink-0 text-[13px] text-text-tertiary">#{ins?.installment_number}</span>
                <Input
                  readOnly
                  size="sm"
                  value={url}
                  className="flex-1 font-mono text-[13px]"
                  onFocus={(e) => e.currentTarget.select()}
                />
                <Button variant="secondary" size="xs" className="max-md:h-11" onClick={() => copyLink(insId)} leadingIcon={<Copy aria-hidden="true" />}>
                  {copiedId === insId ? 'Copied' : 'Copy'}
                </Button>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
