import type { Metadata } from 'next'
import { ChevronRight, Users } from 'lucide-react'
import { getServerTenantId } from '@/lib/auth/tenant'
import { getStaffRevenue, getStaffTransactions } from '@/lib/data/staff-revenue'
import { formatMoney } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/feedback'
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { BarList, EMPTY, Legend, REPORTS_CRUMB, periodLabel, type BarTone } from '@/components/reports/report-ui'
import { notFound } from 'next/navigation'
import { PAYMENT_METHOD_LABEL as METHOD_LABEL } from '@/lib/payments/methods'
import { getArchivePeriods, type ArchiveMode } from '@/lib/reports/period-archive'
import { PeriodArchivePicker } from '@/components/reports/period-archive-picker'

export const metadata: Metadata = { title: 'Staff Revenue Report' }

// Desktop: name · transactions · room · charges · total · share. Phones show name + total only.
const ROW_GRID = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 md:grid-cols-[minmax(0,1fr)_72px_120px_120px_130px_110px]'
const METHOD_TONES: BarTone[] = [1, 2, 3, 4, 5]

export default async function StaffRevenuePage({
  searchParams,
}: {
  searchParams: Promise<{ archiveMode?: string; archiveIdx?: string }>
}) {
  const tenantId = await getServerTenantId()
  if (!tenantId) notFound()

  const sp = await searchParams
  const archiveMode: ArchiveMode = sp.archiveMode === 'month' || sp.archiveMode === 'year' ? sp.archiveMode : 'week'
  const periods = getArchivePeriods(archiveMode)
  const archiveIdx = Math.min(Math.max(parseInt(sp.archiveIdx ?? '0', 10) || 0, 0), periods.length - 1)
  const selectedPeriod = periods[archiveIdx]

  const from = `${selectedPeriod.from}T00:00:00`
  const to   = `${selectedPeriod.to}T23:59:59`
  const staff = await getStaffRevenue(tenantId, from, to)

  // Charge lines per staff (for the expanded row's "Payment" column table) —
  // fetched up front since the row detail is plain HTML <details>, not
  // client-side lazy-loaded.
  const chargesByStaff = new Map<string, Awaited<ReturnType<typeof getStaffTransactions>>>()
  await Promise.all(
    staff.map(async (s) => {
      const txns = await getStaffTransactions(tenantId, s.staffId, from, to)
      chargesByStaff.set(s.staffId, txns.filter((t) => t.source === 'charge'))
    }),
  )

  const grandTotal        = staff.reduce((s, r) => s + r.total, 0)
  const grandRoomRevenue  = staff.reduce((s, r) => s + r.roomRevenue, 0)
  const grandChargesTotal = staff.reduce((s, r) => s + r.chargesRevenue, 0)
  const grandCount        = staff.reduce((s, r) => s + r.paymentsCount, 0)

  const grandMethodTotals = new Map<string, { count: number; amount: number }>()
  for (const s of staff) {
    for (const [method, v] of Object.entries(s.methodTotals)) {
      if (!v) continue
      const e = grandMethodTotals.get(method) ?? { count: 0, amount: 0 }
      e.count += v.count
      e.amount += v.amount
      grandMethodTotals.set(method, e)
    }
  }
  const methodBars = Array.from(grandMethodTotals.entries())
    .sort((a, b) => b[1].amount - a[1].amount)

  const methodLabel = (m: string) => METHOD_LABEL[m as keyof typeof METHOD_LABEL] ?? (m === 'momo' ? 'Mobile money' : m.charAt(0).toUpperCase() + m.slice(1).replace(/_/g, ' '))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        breadcrumbs={[REPORTS_CRUMB, { label: 'Staff revenue' }]}
        title="Staff revenue"
        description="Who collected how much, by payment method."
        toolbar={
          <PeriodArchivePicker
            basePath="/reports/staff-revenue"
            mode={archiveMode}
            periods={periods}
            selectedIdx={archiveIdx}
          />
        }
      />

      <StatStrip columns={3}>
        <Stat label="Staff who took payments" value={staff.length} hint={`${grandCount} payment${grandCount === 1 ? "" : "s"} recorded`} />
        {/* Full width on phones, so it doesn't sit beside an empty cell above the method bar. */}
        <Stat
          className="max-sm:col-span-full"
          label="Money received"
          info={`Payments your team recorded, ${periodLabel(selectedPeriod, archiveMode, true)}: room payments plus extra charges.`}
          value={<Money value={grandTotal} />}
          hint={<>{formatMoney(grandRoomRevenue)} rooms · {formatMoney(grandChargesTotal)} extras</>}
        />
        <div className="col-span-full bg-surface px-4 py-3.5 md:col-span-1 sm:px-5 sm:py-4">
          <p className="text-[13px] font-medium text-text-secondary">By method</p>
          {methodBars.length === 0 ? (
            <p className="mt-1 text-xl font-semibold text-text-tertiary">{EMPTY}</p>
          ) : (
            <>
              <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-surface-sunken" aria-hidden="true">
                {methodBars.map(([method, v], i) => (
                  <div
                    key={method}
                    title={`${methodLabel(method)}: ${formatMoney(v.amount)}`}
                    className={['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5'][i % 5]}
                    style={{ width: `${grandTotal > 0 ? (v.amount / grandTotal) * 100 : 0}%` }}
                  />
                ))}
              </div>
              <div className="mt-2.5">
                <Legend items={methodBars.slice(0, 4).map(([m, v], i) => ({ label: <>{methodLabel(m)} <span className="num font-medium text-text-primary">{formatMoney(v.amount)}</span></>, tone: METHOD_TONES[i % 5] }))} />
              </div>
            </>
          )}
        </div>
      </StatStrip>

      {staff.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users />}
            title={`No payments recorded ${periodLabel(selectedPeriod, archiveMode, true).startsWith('this') ? periodLabel(selectedPeriod, archiveMode, true) : `in ${periodLabel(selectedPeriod, archiveMode, true)}`}`}
            description="Payments a team member records show up here. Pick another period from the date button."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className={`${ROW_GRID} border-b border-border bg-surface-raised px-4 py-2.5 text-xs font-medium text-text-secondary sm:px-5`}>
            <span>Staff member</span>
            <span className="hidden text-right md:block">Payments</span>
            <span className="hidden text-right md:block">Rooms</span>
            <span className="hidden text-right md:block">Extras</span>
            <span className="text-right">Total</span>
            <span className="hidden text-right md:block">Share</span>
          </div>

          <div className="divide-y divide-border-muted">
            {staff.map((s) => {
              const sharePct = grandTotal > 0 ? Math.round((s.total / grandTotal) * 100) : 0
              const methods = Object.entries(s.methodTotals)
                .filter((e): e is [string, { count: number; amount: number }] => !!e[1])
                .sort((a, b) => b[1].amount - a[1].amount)
              const charges = chargesByStaff.get(s.staffId) ?? []

              return (
                <details key={s.staffId} className="group">
                  <summary
                    className={`${ROW_GRID} min-h-14 cursor-pointer list-none px-4 py-2.5 transition-colors hover:bg-surface-raised sm:px-5 [&::-webkit-details-marker]:hidden`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <ChevronRight className="size-4 shrink-0 text-text-tertiary transition-transform duration-fast group-open:rotate-90" aria-hidden="true" />
                      <span className="min-w-0">
                        {/* Phones: the name wraps and the payment count gets its own line; the email shows from tablet up. */}
                        <span className="block text-sm font-medium text-text-primary md:truncate">{s.staffName}</span>
                        {s.staffEmail && <span className="hidden truncate text-xs text-text-tertiary md:block">{s.staffEmail}</span>}
                        <span className="block text-xs text-text-tertiary md:hidden">
                          {s.paymentsCount} payment{s.paymentsCount === 1 ? '' : 's'}
                        </span>
                      </span>
                    </span>
                    <span className="num hidden text-right text-sm text-text-secondary md:block">{s.paymentsCount}</span>
                    <Money value={s.roomRevenue} className="hidden text-right text-sm text-text-secondary md:block" />
                    <Money value={s.chargesRevenue} className="hidden text-right text-sm text-text-secondary md:block" />
                    <Money value={s.total} className="text-right text-sm font-semibold text-text-primary" />
                    <span className="hidden items-center justify-end gap-2 md:flex">
                      <span className="h-1.5 w-12 overflow-hidden rounded-full bg-surface-sunken" aria-hidden="true">
                        <span className="block h-full rounded-full bg-chart-1" style={{ width: `${sharePct}%` }} />
                      </span>
                      <span className="num w-9 text-right text-xs text-text-secondary">{sharePct}%</span>
                    </span>
                  </summary>

                  <div className="flex flex-col gap-5 border-t border-border-muted bg-surface-raised px-4 py-4 sm:px-5">
                    <dl className="grid grid-cols-3 gap-3">
                      <div className="rounded-md border border-border-muted bg-surface p-3">
                        <dt className="text-xs text-text-tertiary">Room</dt>
                        <dd className="mt-0.5 text-sm font-semibold"><Money value={s.roomRevenue} /></dd>
                      </div>
                      <div className="rounded-md border border-border-muted bg-surface p-3">
                        <dt className="text-xs text-text-tertiary">Extra charges</dt>
                        <dd className="mt-0.5 text-sm font-semibold"><Money value={s.chargesRevenue} /></dd>
                      </div>
                      <div className="rounded-md border border-border-muted bg-surface p-3">
                        <dt className="text-xs text-text-tertiary">Total</dt>
                        <dd className="mt-0.5 text-sm font-semibold"><Money value={s.total} /></dd>
                      </div>
                    </dl>

                    {methods.length > 0 && (
                      <div>
                        <h3 className="mb-2.5 text-[13px] font-medium text-text-secondary">By payment method</h3>
                        <BarList
                          items={methods.map(([method, v]) => {
                            const pct = s.total > 0 ? Math.round((v.amount / s.total) * 100) : 0
                            return {
                              key: method,
                              label: <>{methodLabel(method)} <span className="text-text-tertiary">· {v.count}</span></>,
                              value: <><Money value={v.amount} /> · {pct}%</>,
                              pct,
                            }
                          })}
                        />
                      </div>
                    )}

                    {charges.length > 0 && (
                      <div>
                        <h3 className="mb-2 text-[13px] font-medium text-text-secondary">Charges</h3>
                        <div className="overflow-hidden rounded-md border border-border bg-surface">
                          <Table density="compact" caption={`Charges collected by ${s.staffName}`}>
                            <THead>
                              <TR>
                                <TH>Description</TH>
                                <TH>Booking</TH>
                                <TH align="right">Amount</TH>
                                <TH className="hidden sm:table-cell">Payment</TH>
                              </TR>
                            </THead>
                            <TBody>
                              {charges.map((c) => (
                                <TR key={c.id}>
                                  <TD>{c.description ?? EMPTY}</TD>
                                  <TD muted label="Booking"><span className="ref-number">{c.bookingRef}</span></TD>
                                  <TD align="right" label="Amount"><Money value={c.amount} /></TD>
                                  <TD muted className="hidden sm:table-cell" label="Payment">{methodLabel(c.method)}</TD>
                                </TR>
                              ))}
                            </TBody>
                          </Table>
                        </div>
                      </div>
                    )}
                  </div>
                </details>
              )
            })}
          </div>

          <div className={`${ROW_GRID} border-t border-border bg-surface-raised px-4 py-3 text-sm font-semibold text-text-primary sm:px-5`}>
            <span className="pl-6">Total</span>
            <span className="num hidden text-right md:block">{grandCount}</span>
            <Money value={grandRoomRevenue} className="hidden text-right md:block" />
            <Money value={grandChargesTotal} className="hidden text-right md:block" />
            <Money value={grandTotal} className="text-right" />
            <span className="hidden md:block" />
          </div>
        </Card>
      )}
    </div>
  )
}
