import type { Metadata } from 'next'
import Link from 'next/link'
import { Banknote, RefreshCw } from 'lucide-react'

import { getFxRevaluationPreview } from '@/lib/data/fx-revaluation'
import { formatDate, formatMoney, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { FxRevalRunButton } from '@/components/accounting/fx-revaluation-client'
import { PageHeader } from '@/components/ui/page-header'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Card, CardContent } from '@/components/ui/card'
import { Table, THead, TBody, TFoot, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { Field } from '@/components/ui/field'
import { DatePicker } from '@/components/ui/date-picker'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = { title: 'Revalue foreign bills' }

function Delta({ value, className }: { value: number; className?: string }) {
  // A rise in what you owe is a loss; a fall is a gain. Sign carries it too.
  if (value === 0) return <span className={cn('num text-text-tertiary', className)}>—</span>
  return (
    <span className={cn('num whitespace-nowrap', value > 0 ? 'text-danger' : 'text-success', className)}>
      {formatMoney(value, { sign: 'always' })}
      <span className="sr-only">{value > 0 ? ' loss' : ' gain'}</span>
    </span>
  )
}

export default async function FxRevaluationPage({
  searchParams,
}: {
  searchParams: Promise<{ asOf?: string }>
}) {
  const sp = await searchParams
  const today = new Date().toISOString().slice(0, 10)
  const asOf = sp.asOf ?? today

  const preview = await getFxRevaluationPreview(asOf)

  if (!preview) {
    return (
      <Card>
        <EmptyState icon={<Banknote />} title="Revaluation isn’t available" description="Sign in to a property to revalue its bills." />
      </Card>
    )
  }

  const hasRows = preview.rows.length > 0

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        breadcrumbs={[{ label: 'Exchange rates', href: '/accounting/fx' }, { label: 'Revalue bills' }]}
        title="Revalue foreign bills"
        description="Re-price unpaid supplier bills in foreign currency at the latest rate and post the gain or loss"
      />

      <Card>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <form method="GET" className="flex flex-wrap items-end gap-2">
            <Field label="Revalue as at">
              <DatePicker name="asOf" defaultValue={asOf} max={today} className="w-44" />
            </Field>
            <Button type="submit" variant="secondary" leadingIcon={<RefreshCw />}>Update</Button>
          </form>
          <FxRevalRunButton
            asOf={asOf}
            alreadyPosted={preview.alreadyPosted}
            missingRates={preview.missingRates}
            hasRows={hasRows}
            netAdjustment={preview.netAdjustment}
          />
        </CardContent>
      </Card>

      {preview.alreadyPosted && (
        <Alert tone="info" title="Already posted">A revaluation has already been posted for {formatDate(asOf)}.</Alert>
      )}
      {preview.missingRates.length > 0 && (
        <Alert
          tone="warning"
          title={`No rate for ${preview.missingRates.join(', ')}`}
          action={<Button asChild size="sm" variant="secondary"><Link href="/accounting/fx">Add rates</Link></Button>}
        >
          Add a rate for each currency before you post.
        </Alert>
      )}

      {!hasRows ? (
        <Card>
          <EmptyState
            icon={<Banknote />}
            title="No unpaid foreign-currency bills"
            description="Bills you record in dollars, euros or another currency show here until they are paid."
          />
        </Card>
      ) : (
        <>
          <StatStrip columns={3}>
            <Stat label="Loss" value={<Money value={preview.totalLoss} />} hint="Bills now cost more in cedis" />
            <Stat label="Gain" value={<Money value={preview.totalGain} />} hint="Bills now cost less in cedis" />
            <Stat
              label="Net adjustment"
              value={<Delta value={preview.netAdjustment} />}
              hint={preview.netAdjustment > 0 ? 'Overall a loss' : preview.netAdjustment < 0 ? 'Overall a gain' : 'No change'}
            />
          </StatStrip>

          <Card className="hidden overflow-hidden md:block">
            <Table caption="Bills to revalue">
              <THead>
                <TR>
                  <TH>Supplier</TH>
                  <TH align="right">Still owed</TH>
                  <TH align="right">Rate then</TH>
                  <TH align="right">Rate now</TH>
                  <TH align="right">In books</TH>
                  <TH align="right">Restated</TH>
                  <TH align="right">Change</TH>
                </TR>
              </THead>
              <TBody>
                {preview.rows.map((r) => (
                  <TR key={r.bill_id} href={`/accounting/ap/${r.bill_id}`}>
                    <TD className="max-w-[14rem]">
                      <RowLink href={`/accounting/ap/${r.bill_id}`}>{r.vendor_name}</RowLink>
                      <span className="block truncate text-[13px] text-text-tertiary">{r.description}</span>
                    </TD>
                    <TD align="right">{r.currency_code} {formatNumber(r.foreignOutstanding / 100, 2)}</TD>
                    <TD align="right" muted>{r.capture_rate.toFixed(4)}</TD>
                    <TD align="right" muted>
                      {r.current_rate.toFixed(4)}
                      <span className="block text-xs text-text-tertiary">{formatDate(r.rate_as_of)}</span>
                    </TD>
                    <TD align="right" muted><Money value={r.ghsBalance} /></TD>
                    <TD align="right"><Money value={r.restatedBalance} /></TD>
                    <TD align="right" className="font-medium"><Delta value={r.delta} /></TD>
                  </TR>
                ))}
              </TBody>
              <TFoot>
                <TR>
                  <TD colSpan={4}>Totals</TD>
                  <TD align="right"><Money value={preview.rows.reduce((s, r) => s + r.ghsBalance, 0)} /></TD>
                  <TD align="right"><Money value={preview.rows.reduce((s, r) => s + r.restatedBalance, 0)} /></TD>
                  <TD align="right"><Delta value={preview.netAdjustment} /></TD>
                </TR>
              </TFoot>
            </Table>
          </Card>

          <div className="md:hidden">
            <ListGroup>
              {preview.rows.map((r) => (
                <ListRow
                  key={r.bill_id}
                  href={`/accounting/ap/${r.bill_id}`}
                  title={r.vendor_name}
                  subtitle={`${r.currency_code} ${formatNumber(r.foreignOutstanding / 100, 2)} at ${r.current_rate.toFixed(4)}`}
                  trailing={<Money value={r.restatedBalance} />}
                  meta={<Delta value={r.delta} className="text-xs" />}
                />
              ))}
            </ListGroup>
          </div>
        </>
      )}

      <p className="text-xs text-text-tertiary">
        How it works: what is still owed on each bill is converted back to its original currency, then priced at the latest rate up to
        the chosen date. The difference is posted as an unrealised exchange gain or loss against accounts payable.
      </p>
    </div>
  )
}
