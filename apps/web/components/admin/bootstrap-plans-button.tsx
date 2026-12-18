'use client'

import { useState } from 'react'
import { Zap, RefreshCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { formatMoney } from '@/lib/format'

interface Result {
  name: string
  interval: string
  env: string
  planCode: string
  amount: number
  created: boolean
}

export function BootstrapPlansButton() {
  const [busy, setBusy]   = useState<'idempotent' | 'force' | null>(null)
  const [results, setR]   = useState<Result[] | null>(null)
  const [forced, setForced] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const confirm = useConfirm()

  async function run(force: boolean) {
    const ok = await confirm(
      force
        ? {
            title: 'Recreate all Paystack plans?',
            description:
              'Paystack gets a new copy of every plan and the old ones stop being used. Subscriptions only charge the new amounts after the new plan codes are added to the server settings and the app is redeployed.',
            confirmLabel: 'Recreate plans',
            tone: 'danger',
          }
        : {
            title: 'Create missing Paystack plans?',
            description: 'Creates any missing subscription plans on the platform merchant account.',
            confirmLabel: 'Create plans',
          },
    )
    if (!ok) return

    setBusy(force ? 'force' : 'idempotent')
    setError(null); setR(null); setForced(false)
    try {
      const res = await fetch('/api/admin/paystack/bootstrap-plans', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ force }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'Bootstrap failed')
      setR(json.results as Result[])
      setForced(!!json.force)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" leadingIcon={<Zap />} onClick={() => run(false)} disabled={busy !== null} loading={busy === 'idempotent'}>
          Create missing plans
        </Button>
      </div>

      {/* The destructive action sits apart from the safe one, with its reason. */}
      <div className="flex flex-col items-start gap-1 border-t border-border-muted pt-3">
        <p className="text-[13px] text-text-secondary">Only after a price change: makes a new copy of every plan, and the old ones stop being used.</p>
        <Button
          variant="danger-ghost"
          leadingIcon={<RefreshCcw />}
          onClick={() => run(true)}
          disabled={busy !== null}
          loading={busy === 'force'}
          title="Recreate plans from scratch (use after price changes)"
        >
          Recreate all plans
        </Button>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      {results && (
        <div className="rounded-lg border border-border bg-surface-raised p-3 text-[13px]" role="status">
          <p className="mb-2 text-text-secondary">
            {forced
              ? 'Recreated. Paste the new env vars below and redeploy. The old codes are now orphaned.'
              : 'Paste these into the env vars (PAYSTACK_PLAN_<TIER>_<INTERVAL>), then redeploy:'}
          </p>
          <ul className="flex flex-col divide-y divide-border-muted">
            {results.map((r) => (
              <li key={r.env} className="flex flex-col gap-0.5 py-2">
                <span className="ref-number break-all text-text-primary">{r.env}</span>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="ref-number break-all text-text-secondary">{r.planCode}</span>
                  <span className="num text-text-tertiary">{formatMoney(r.amount)}</span>
                  {r.created && <Badge tone="success">New</Badge>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
