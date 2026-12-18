'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { FilterChip } from '@/components/ui/filter-bar'
import { CheckboxField } from '@/components/ui/checkbox'
import { RadioGroup, Radio } from '@/components/ui/radio'
import { DateRangePicker } from '@/components/ui/date-picker'
import { FormSection, FormFooter } from '@/components/ui/form-layout'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'

interface Account {
  id:   string
  code: string
  name: string
  type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'
}

const TYPE_OPTIONS: Account['type'][] = ['revenue', 'expense', 'asset', 'liability', 'equity']
const TYPE_LABEL: Record<Account['type'], string> = {
  revenue: 'Revenue', expense: 'Expenses', asset: 'Assets', liability: 'Liabilities', equity: 'Equity',
}

const PERIOD_OPTIONS = [
  { id: 'mtd',        label: 'This month' },
  { id: 'qtd',        label: 'This quarter' },
  { id: 'ytd',        label: 'Year to date' },
  { id: 'last_month', label: 'Last month' },
  { id: 'last_year',  label: 'Last year' },
  { id: 'custom',     label: 'Choose dates' },
] as const

export function NewReportForm({ accounts }: { accounts: Account[] }) {
  const router = useRouter()

  const [name, setName]               = useState('')
  const [description, setDescription] = useState('')
  const [types, setTypes]             = useState<Set<Account['type']>>(new Set(['revenue', 'expense']))
  const [accountIds, setAccountIds]   = useState<Set<string>>(new Set())
  const [periodKind, setPeriodKind]   = useState<typeof PERIOD_OPTIONS[number]['id']>('mtd')
  const [customFrom, setCustomFrom]   = useState('')
  const [customTo, setCustomTo]       = useState('')
  const [grouping, setGrouping]       = useState<'by_account' | 'by_type'>('by_account')
  const [comparison, setComparison]   = useState<'none' | 'prior_period' | 'prior_year'>('none')
  const [submitting, setSubmitting]   = useState(false)
  const [error, setError]             = useState<string | null>(null)

  const filteredAccounts = accounts.filter((a) => types.has(a.type))

  const toggleType = (t: Account['type']) => {
    setTypes((prev) => {
      const next = new Set(prev)
      if (next.has(t)) next.delete(t); else next.add(t)
      return next
    })
  }

  const toggleAccount = (id: string) => {
    setAccountIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim())          { setError('Give the report a name'); return }
    if (types.size === 0)      { setError('Choose at least one kind of account'); return }
    if (periodKind === 'custom' && (!customFrom || !customTo)) {
      setError('Choose a start and end date'); return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/accounting/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name:        name.trim(),
          description: description.trim() || undefined,
          definition: {
            accountTypes: Array.from(types),
            accountIds:   accountIds.size > 0 ? Array.from(accountIds) : undefined,
            period: {
              kind: periodKind,
              ...(periodKind === 'custom' ? { from: customFrom, to: customTo } : {}),
            },
            grouping,
            comparison,
          },
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Couldn’t save the report (${res.status})`); setSubmitting(false); return }
      router.push(`/accounting/reports/${data.id}`)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save the report')
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <FormSection title="Report">
        <Field label="Name" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="off" />
        </Field>
        <Field label="Description" optional help="A note for yourself about what this report is for">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
      </FormSection>

      <FormSection title="Accounts" description="Pick the kinds of account to include, then narrow it to particular accounts if you like">
        <div role="group" aria-label="Kinds of account" className="flex flex-wrap gap-2">
          {TYPE_OPTIONS.map((t) => (
            <FilterChip key={t} active={types.has(t)} onClick={() => toggleType(t)}>
              {TYPE_LABEL[t]}
            </FilterChip>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] font-medium text-text-primary">
              Particular accounts{accountIds.size > 0 && <span className="text-text-tertiary"> · {accountIds.size} chosen</span>}
            </p>
            {accountIds.size > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setAccountIds(new Set())}>
                Use all
              </Button>
            )}
          </div>
          <div className="max-h-72 overflow-y-auto rounded-md border border-border">
            {filteredAccounts.length === 0 ? (
              <p className="px-3 py-4 text-center text-[13px] text-text-tertiary">Choose at least one kind of account above.</p>
            ) : (
              <ul role="list" className="divide-y divide-border-muted">
                {filteredAccounts.map((a) => (
                  <li key={a.id} className="px-3 py-2">
                    <CheckboxField
                      checked={accountIds.has(a.id)}
                      onCheckedChange={() => toggleAccount(a.id)}
                      label={<><span className="num mr-2 text-xs text-text-tertiary">{a.code}</span>{a.name}</>}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="text-[13px] text-text-tertiary">Leave all unticked to include every account of the kinds chosen.</p>
        </div>
      </FormSection>

      <FormSection title="Period">
        <RadioGroup
          name="period"
          legend="Period"
          hideLegend
          layout="inline"
          value={periodKind}
          onValueChange={(v: string) => setPeriodKind(v as typeof periodKind)}
        >
          {PERIOD_OPTIONS.map((p) => <Radio key={p.id} value={p.id} label={p.label} />)}
        </RadioGroup>
        {periodKind === 'custom' && (
          <Field label="Dates" required>
            <DateRangePicker
              value={{ from: customFrom, to: customTo }}
              onValueChange={(v) => { setCustomFrom(v.from ?? ''); setCustomTo(v.to ?? '') }}
            />
          </Field>
        )}
      </FormSection>

      <FormSection title="Layout">
        <RadioGroup
          name="grouping"
          legend="Group results"
          layout="inline"
          value={grouping}
          onValueChange={(v: string) => setGrouping(v as typeof grouping)}
        >
          <Radio value="by_account" label="By account" />
          <Radio value="by_type" label="By kind of account" />
        </RadioGroup>
        <RadioGroup
          name="comparison"
          legend="Compare with"
          layout="inline"
          value={comparison}
          onValueChange={(v: string) => setComparison(v as typeof comparison)}
        >
          <Radio value="none" label="Nothing" />
          <Radio value="prior_period" label="The period before" />
          <Radio value="prior_year" label="Same dates last year" />
        </RadioGroup>
        <p className="text-[13px] text-text-tertiary">A comparison adds the earlier amount and the change to the report.</p>
      </FormSection>

      {error && <Alert tone="danger">{error}</Alert>}

      <FormFooter>
        <Button asChild variant="secondary"><Link href="/accounting/reports">Cancel</Link></Button>
        <Button type="submit" loading={submitting}>Save and run</Button>
      </FormFooter>
    </form>
  )
}
