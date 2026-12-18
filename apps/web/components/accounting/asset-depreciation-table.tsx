'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Package, Pencil } from 'lucide-react'

import type { DepreciableAsset } from '@/lib/data/depreciation'
import { formatMoney } from '@/lib/format'
import { Money } from '@/components/ui/money'
import { Button, IconButton } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogFooter, DialogClose } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { MoneyInput } from '@/components/ui/money-input'
import { RadioGroup, RadioCard } from '@/components/ui/radio'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'

const categoryLabel = (c: string) => (c ? c.charAt(0).toUpperCase() + c.slice(1).replace(/_/g, ' ') : '')

function methodLabel(a: DepreciableAsset) {
  return a.depreciation_method === 'declining_balance'
    ? `Declining balance ×${a.declining_factor.toFixed(1)}`
    : 'Straight line'
}

function lifeLabel(a: DepreciableAsset) {
  if (!a.useful_life_months) return null
  const m = a.useful_life_months
  return m % 12 === 0 ? `${m / 12} ${m === 12 ? 'year' : 'years'}` : `${m} months`
}

export function AssetDepreciationTable({ assets }: { assets: DepreciableAsset[] }) {
  if (assets.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<Package />}
          title="No assets to depreciate"
          description="Add furniture, appliances and equipment with a purchase price, then set how long each one lasts."
          action={<Button asChild variant="secondary"><Link href="/assets/new">Add asset</Link></Button>}
        />
      </Card>
    )
  }

  return (
    <>
      <Card className="hidden overflow-hidden md:block">
        <Table caption="Assets and depreciation settings">
          <THead>
            <TR>
              <TH>Asset</TH>
              <TH align="right">Cost</TH>
              <TH align="right">Per month</TH>
              <TH align="right">Written off</TH>
              <TH align="right">Book value</TH>
              <TH><span className="sr-only">Actions</span></TH>
            </TR>
          </THead>
          <TBody>
            {assets.map((a) => (
              <TR key={a.id}>
                <TD className="max-w-[16rem]">
                  <span className="block truncate font-medium">{a.name}</span>
                  <span className="block truncate text-[13px] text-text-tertiary">
                    {categoryLabel(a.category)} · {lifeLabel(a) ? `${methodLabel(a)}, ${lifeLabel(a)}` : 'Life not set'}
                  </span>
                </TD>
                <TD align="right">{a.purchase_price ? <Money value={a.purchase_price} /> : <span className="text-text-tertiary">—</span>}</TD>
                <TD align="right" muted>{a.monthlyDepreciation > 0 ? <Money value={a.monthlyDepreciation} /> : '—'}</TD>
                <TD align="right" muted>{a.accumulated_depreciation > 0 ? <Money value={a.accumulated_depreciation} /> : '—'}</TD>
                <TD align="right" className="font-medium">
                  {a.purchase_price ? <Money value={a.netBookValue} /> : '—'}
                  {a.isFullyDepreciated && <span className="block text-xs font-normal text-text-tertiary">Fully written off</span>}
                </TD>
                <TD actions>
                  <EditDepreciation asset={a} />
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>

      <div className="md:hidden">
        <ListGroup>
          {assets.map((a) => (
            <ListRow
              key={a.id}
              title={a.name}
              subtitle={lifeLabel(a) ? `${formatMoney(a.monthlyDepreciation)} a month · ${lifeLabel(a)}` : 'Life not set'}
              trailing={a.purchase_price ? <Money value={a.netBookValue} /> : '—'}
              meta={!lifeLabel(a) && a.purchase_price ? <Badge tone="warning">Needs setup</Badge> : undefined}
              control={<EditDepreciation asset={a} compact />}
            />
          ))}
        </ListGroup>
      </div>
    </>
  )
}

/**
 * Edit one asset's depreciation settings. Same request and fields as the
 * old inline row editor (POST /api/accounting/depreciation/config).
 */
function EditDepreciation({ asset, compact }: { asset: DepreciableAsset; compact?: boolean }) {
  const router = useRouter()
  const [open, setOpen]       = useState(false)
  const [life, setLife]       = useState(asset.useful_life_months?.toString() ?? '')
  const [salvage, setSalvage] = useState(((asset.salvage_value ?? 0) / 100).toFixed(2))
  const [method, setMethod]   = useState<'straight_line' | 'declining_balance'>(asset.depreciation_method)
  const [factor, setFactor]   = useState((asset.declining_factor ?? 2).toString())
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState<string | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const lifeNum    = life ? parseInt(life, 10) : null
    const salvageNum = parseFloat(salvage)
    const factorNum  = parseFloat(factor)
    if (lifeNum !== null && (!Number.isInteger(lifeNum) || lifeNum <= 0)) { setError('Enter the life as a whole number of months'); return }
    if (!Number.isFinite(salvageNum) || salvageNum < 0) { setError('Enter a value left at the end of 0 or more'); return }
    if (method === 'declining_balance' && (!Number.isFinite(factorNum) || factorNum <= 0)) { setError('Enter a rate multiplier above 0'); return }

    setSaving(true)
    try {
      const res = await fetch('/api/accounting/depreciation/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          asset_id:            asset.id,
          useful_life_months:  lifeNum,
          salvage_value:       Math.round(salvageNum * 100),
          depreciation_method: method,
          declining_factor:    method === 'declining_balance' ? factorNum : undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Couldn’t save (${res.status})`); setSaving(false); return }
      setOpen(false)
      toast.success(`${asset.name} updated`)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setError(null) }}>
      {compact ? (
        <IconButton type="button" label={`Edit depreciation for ${asset.name}`} icon={<Pencil />} onClick={() => setOpen(true)} />
      ) : (
        <Button type="button" variant="ghost" size="sm" leadingIcon={<Pencil />} onClick={() => setOpen(true)} aria-label={`Edit depreciation for ${asset.name}`}>
          Edit
        </Button>
      )}
      <DialogContent
        title={`Depreciation for ${asset.name}`}
        description={asset.purchase_price ? <>Bought for {formatMoney(asset.purchase_price)}</> : 'No purchase price recorded'}
      >
        <form onSubmit={save} className="flex flex-col gap-4">
          <RadioGroup
            name={`method-${asset.id}`}
            legend="Method"
            layout="cards"
            columns={2}
            value={method}
            onValueChange={(v: string) => setMethod(v as typeof method)}
          >
            <RadioCard value="straight_line" label="Straight line" description="The same amount every month" />
            <RadioCard value="declining_balance" label="Declining balance" description="More in early months, less later" />
          </RadioGroup>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Useful life" help="In months, for example 60 for five years">
              <Input type="number" inputMode="numeric" min={1} step={1} value={life} onChange={(e) => setLife(e.target.value)} className="num" />
            </Field>
            <Field label="Value left at the end" help="What you could sell it for when worn out">
              <MoneyInput value={salvage} onChange={(e) => setSalvage(e.target.value)} />
            </Field>
            {method === 'declining_balance' && (
              <Field label="Rate multiplier" help="2 means double the straight-line rate">
                <Input type="number" inputMode="decimal" step={0.1} min={0.1} value={factor} onChange={(e) => setFactor(e.target.value)} className="num" />
              </Field>
            )}
          </div>
          {error && <Alert tone="danger">{error}</Alert>}
          <DialogFooter>
            <DialogClose asChild><Button type="button" variant="secondary">Cancel</Button></DialogClose>
            <Button type="submit" loading={saving}>Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
