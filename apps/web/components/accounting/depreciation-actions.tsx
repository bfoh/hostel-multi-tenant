'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Play } from 'lucide-react'

import { formatDate, formatMoney } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Select } from '@/components/ui/select'
import { Field } from '@/components/ui/field'
import { Alert } from '@/components/ui/feedback'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

interface Props {
  nextPeriod:        { year: number; month: number }
  thisMonthEstimate: number
  configuredCount:   number
  unconfiguredCount: number
}

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

export function DepreciationActions({ nextPeriod, thisMonthEstimate, configuredCount, unconfiguredCount }: Props) {
  const router = useRouter()
  const confirm = useConfirm()
  const [year, setYear]   = useState(nextPeriod.year)
  const [month, setMonth] = useState(nextPeriod.month)
  const [running, setRunning] = useState(false)
  const [error, setError]     = useState<string | null>(null)

  const periodLabel = formatDate(new Date(Date.UTC(year, month - 1, 1)), 'month')

  async function run() {
    const ok = await confirm({
      title: `Post depreciation for ${periodLabel}?`,
      description: 'This adds a journal entry. Journal entries can’t be edited afterwards.',
      confirmLabel: 'Post depreciation',
    })
    if (!ok) return
    setRunning(true); setError(null)
    try {
      const res = await fetch('/api/accounting/depreciation/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year, month }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Couldn’t post (${res.status})`); setRunning(false); return }
      toast.success(
        `Depreciation posted for ${periodLabel}`,
        `${formatMoney(data.total_amount)} across ${data.asset_count} asset${data.asset_count === 1 ? '' : 's'}`,
      )
      setRunning(false)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t post')
      setRunning(false)
    }
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-text-primary">Post this month’s depreciation</h2>
            <p className="mt-1 text-sm text-text-secondary">
              About <span className="num font-medium text-text-primary">{formatMoney(thisMonthEstimate)}</span> across {configuredCount} asset{configuredCount === 1 ? '' : 's'}.
              The month shown is the next one not yet posted.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Month">
              <Select
                value={String(month)}
                onValueChange={(v) => setMonth(parseInt(v, 10))}
                options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
                className="w-36"
              />
            </Field>
            <Field label="Year">
              <Select
                value={String(year)}
                onValueChange={(v) => setYear(parseInt(v, 10))}
                options={Array.from({ length: 4 }, (_, i) => new Date().getFullYear() - 1 + i).map((y) => ({ value: String(y), label: String(y) }))}
                className="w-24"
              />
            </Field>
            <Button type="button" onClick={run} loading={running} disabled={thisMonthEstimate === 0} leadingIcon={<Play />}>
              Post depreciation
            </Button>
          </div>
        </div>

        {unconfiguredCount > 0 && (
          <Alert tone="warning">
            {unconfiguredCount} asset{unconfiguredCount === 1 ? ' has' : 's have'} a price but no useful life, so {unconfiguredCount === 1 ? 'it is' : 'they are'} left out. Set the life below to include {unconfiguredCount === 1 ? 'it' : 'them'}.
          </Alert>
        )}
        {thisMonthEstimate === 0 && unconfiguredCount === 0 && (
          <p className="text-[13px] text-text-tertiary">Nothing to post: no asset has a useful life set yet.</p>
        )}
        {error && <Alert tone="danger">{error}</Alert>}
      </CardContent>
    </Card>
  )
}
