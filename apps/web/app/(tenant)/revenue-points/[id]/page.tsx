import type { Metadata } from 'next'
import Link from 'next/link'
import { Printer } from 'lucide-react'
import { getServerTenantId } from '@/lib/auth/tenant'
import { createAdminClient } from '@/lib/supabase/admin'
import { getRevenuePointItems, getRevenuePointSales } from '@/lib/data/revenue-points'
import { formatMoney, formatTime, formatDateTime, toISODate } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { SectionHeader } from '@/components/ui/page-header'
import { TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { notFound } from 'next/navigation'
import { POSClient } from './pos-client'
import { PublicConfigEditor } from '@/components/revenue-points/public-config-editor'
import { VerifyCodeWidget } from '@/components/revenue-points/verify-code-widget'
import { LaundryQueue } from '@/components/revenue-points/laundry-queue'
import { SettleSaleButton } from '@/components/revenue-points/settle-sale-button'

export const metadata: Metadata = { title: 'Point of sale' }

// Sale states → shared status tones (lib/status has no "pending_pickup"/"washing").
const SALE_STATUS: Record<string, { status: string; label: string }> = {
  pending_pickup: { status: 'pending',     label: 'Awaiting cash' },
  completed:      { status: 'paid',        label: 'Paid' },
  collected:      { status: 'completed',   label: 'Collected' },
  received:       { status: 'confirmed',   label: 'Received' },
  washing:        { status: 'in_progress', label: 'Washing' },
  ready:          { status: 'ready',       label: 'Ready' },
  cancelled:      { status: 'cancelled',   label: 'Cancelled' },
}
const saleStatus = (s: string | null | undefined) => SALE_STATUS[s ?? 'completed'] ?? { status: s ?? '', label: undefined }
const METHOD_LABEL: Record<string, string> = {
  cash: 'Cash', momo: 'Mobile money', momo_mtn: 'MTN MoMo', momo_vodafone: 'Telecel Cash', momo_airteltigo: 'AirtelTigo Money',
  card: 'Card', on_account: 'Charged to room', mobile_money: 'Mobile money (link)', bank_transfer: 'Bank transfer',
}
const methodLabel = (m: string | null | undefined) => (m ? METHOD_LABEL[m] ?? m.charAt(0).toUpperCase() + m.slice(1).replace(/_/g, ' ') : '—')

export default async function RevenuePointPOSPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const tenantId = await getServerTenantId()
  if (!tenantId) notFound()

  const supabase = createAdminClient()

  // Get revenue point details
  const { data: point } = await supabase
    .from('revenue_points')
    .select('*')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .single()

  if (!point) notFound()

  const [items, recentSales, tenantRow] = await Promise.all([
    getRevenuePointItems(tenantId, id),
    getRevenuePointSales(tenantId, id, 15),
    supabase.from('tenants').select('slug, paystack_subaccount_code').eq('id', tenantId).single(),
  ])
  const tenantSlug    = (tenantRow.data as any)?.slug as string | undefined
  const paystackReady = !!process.env.PAYSTACK_SECRET_KEY && !!(tenantRow.data as any)?.paystack_subaccount_code
  const publicEnabled = (point as any).public_enabled === true
  const publicConfig  = ((point as any).public_config as Record<string, any> | null) ?? {}
  const pointType     = (point as any).type as string

  const TYPE_LABEL: Record<string, string> = {
    gym: 'Gym', sports: 'Sports centre', cafeteria: 'Cafeteria', restaurant: 'Restaurant', mini_mart: 'Mini-mart',
    laundry: 'Laundry', printing: 'Printing', parking: 'Parking', other: 'Revenue point',
  }
  const hasPortal = !!tenantSlug && ['gym','sports','laundry','restaurant','cafeteria'].includes(pointType)
  const today = toISODate(new Date())
  const when = (iso: string | null | undefined) => (!iso ? '—' : toISODate(iso) === today ? formatTime(iso) : formatDateTime(iso))

  return (
    <div>
      <PageHeader
        title={String(point.name)}
        breadcrumbs={[{ label: 'Revenue points', href: '/revenue-points' }, { label: String(point.name) }]}
        meta={(point as any).is_active === false ? <Badge tone="neutral" dot>Inactive</Badge> : undefined}
        description={`${TYPE_LABEL[pointType] ?? 'Revenue point'} · take payments and see recent sales.`}
        actions={
          hasPortal && publicEnabled ? (
            <Button variant="secondary" leadingIcon={<Printer />} asChild>
              <Link href={`/revenue-points/${id}/qr-print`}>Print QR codes</Link>
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-8">
        <POSClient
          revenuePointId={id}
          items={items}
          paystackEnabled={paystackReady}
        />

        {(pointType === 'laundry' || (publicEnabled && ['gym','sports','laundry'].includes(pointType))) && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {pointType === 'laundry' && <LaundryQueue pointId={id} />}
            {publicEnabled && ['gym','sports','laundry'].includes(pointType) && (
              <VerifyCodeWidget pointId={id} pointType={pointType} />
            )}
          </div>
        )}

        {recentSales.length > 0 && (
          <section>
            <SectionHeader title="Recent sales" className="mb-3" />
            <TableCard className="hidden md:block">
              <Table caption="Recent sales">
                <THead>
                  <TR>
                    <TH>Item</TH>
                    <TH align="right">Qty</TH>
                    <TH align="right">Amount</TH>
                    <TH>Payment</TH>
                    <TH>Status</TH>
                    <TH>Time</TH>
                    <TH align="right"><span className="sr-only">Actions</span></TH>
                  </TR>
                </THead>
                <TBody>
                  {recentSales.map((s) => {
                    const st = saleStatus(s.status)
                    return (
                      <TR key={s.id}>
                        <TD>
                          <span className="block text-text-primary">{s.itemName}</span>
                          {s.customer_name && <span className="block text-[13px] text-text-tertiary">{s.customer_name}</span>}
                        </TD>
                        <TD align="right" muted>{s.quantity}</TD>
                        <TD align="right"><Money value={s.total_amount} className="font-medium" /></TD>
                        <TD muted>{methodLabel(s.payment_method)}</TD>
                        <TD><StatusBadge status={st.status} label={st.label} /></TD>
                        <TD muted className="whitespace-nowrap">{when(s.sold_at)}</TD>
                        <TD actions>
                          {s.status === 'pending_pickup' && (
                            <SettleSaleButton saleId={s.id} amountLabel={formatMoney(s.total_amount)} />
                          )}
                        </TD>
                      </TR>
                    )
                  })}
                </TBody>
              </Table>
            </TableCard>
            <ListGroup inset className="md:hidden">
              {recentSales.map((s) => {
                const st = saleStatus(s.status)
                return (
                  <ListRow
                    key={s.id}
                    title={`${s.itemName}${s.quantity > 1 ? ` × ${s.quantity}` : ''}`}
                    subtitle={[s.customer_name, methodLabel(s.payment_method), when(s.sold_at)].filter(Boolean).join(' · ')}
                    trailing={<Money value={s.total_amount} />}
                    meta={<StatusBadge status={st.status} label={st.label} />}
                    control={s.status === 'pending_pickup' ? <SettleSaleButton saleId={s.id} amountLabel={formatMoney(s.total_amount)} /> : undefined}
                  />
                )
              })}
            </ListGroup>
          </section>
        )}

        {hasPortal && (
          <div className="w-full max-w-form">
            <PublicConfigEditor
              pointId={id}
              type={pointType as any}
              publicEnabled={publicEnabled}
              config={publicConfig}
              tenantSlug={tenantSlug!}
              paystackReady={paystackReady}
            />
          </div>
        )}
      </div>
    </div>
  )
}
