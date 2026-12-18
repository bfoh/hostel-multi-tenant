import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getOccupantSession } from '@/lib/auth/occupant-session'
import { createAdminClient } from '@/lib/supabase/admin'
import { OrderTracker } from '@/components/occupant-portal/food/order-tracker'
import { PortalPageHeader } from '@/components/occupant-portal/page-header'
import { formatDate } from '@/lib/format'
import { Alert } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Order · Food' }

export default async function OrderTrackerPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getOccupantSession()
  if (!session) redirect('/login')

  const { id } = await params
  const admin = createAdminClient() as any
  const { data: order } = await admin
    .from('food_orders')
    .select('*, food_order_items(*)')
    .eq('id', id)
    .eq('tenant_id', session.tenantId)
    .eq('occupant_id', session.occupantId)
    .maybeSingle()
  if (!order) notFound()

  // Just placed (within two minutes, still waiting for the kitchen): confirm it.
  const justPlaced = order.status === 'placed' && order.placed_at
    && Date.now() - new Date(order.placed_at).getTime() < 2 * 60 * 1000

  return (
    <div>
      <PortalPageHeader
        back={{ href: '/occupant-portal/food', label: 'Food' }}
        title={`Order ${order.order_ref}`}
        description={`Placed ${formatDate(order.placed_at)}`}
      />
      {justPlaced && (
        <Alert tone="success" title="Order sent to the kitchen" className="mb-4">
          We’ll show each step here. Collect it when it’s marked Ready.
        </Alert>
      )}
      <OrderTracker initial={order} color={session.tenantColor} />
    </div>
  )
}
