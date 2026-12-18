import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { OrderQueue } from '@/components/food/order-queue'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'Food orders' }

export default async function FoodOrdersPage() {
  const headersList = await headers()
  const tenantId = headersList.get('x-tenant-id')
  if (!tenantId) redirect('/login')

  const admin = createAdminClient() as any
  const orders: any[] = []
  const pageSize = 1000
  for (let from = 0; ; from += pageSize) {
    const { data } = await admin
      .from('food_orders')
      .select('*, food_order_items(*), occupant:occupants(first_name, last_name, phone)')
      .eq('tenant_id', tenantId)
      .in('status', ['placed','preparing','ready'])
      .order('placed_at', { ascending: true })
      .range(from, from + pageSize - 1)
    orders.push(...(data ?? []))
    if ((data ?? []).length < pageSize) break
  }

  return (
    <div>
      <PageHeader
        title="Food orders"
        description="Open orders, oldest first. Updates live as orders come in."
      />
      <OrderQueue tenantId={tenantId} initialOrders={orders} />
    </div>
  )
}
