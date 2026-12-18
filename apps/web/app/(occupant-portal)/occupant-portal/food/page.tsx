import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Utensils, ChefHat, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getOccupantSession } from '@/lib/auth/occupant-session'
import { createAdminClient } from '@/lib/supabase/admin'
import { getTodaysMenu } from '@/lib/food/menu'
import { MenuGrid } from '@/components/occupant-portal/food/menu-grid'
import { PortalPageHeader } from '@/components/occupant-portal/page-header'
import { EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Food · My Portal' }

export default async function OccupantFoodPage() {
  const session = await getOccupantSession()
  if (!session) redirect('/login')

  const admin = createAdminClient() as any
  const { data: tenant } = await admin
    .from('tenants')
    .select('food_orders_enabled')
    .eq('id', session.tenantId)
    .maybeSingle()

  if (!tenant?.food_orders_enabled) {
    return (
      <div>
        <PortalPageHeader title="Food" />
        <EmptyState
          className="rounded-xl border border-border bg-surface"
          icon={<Utensils aria-hidden="true" />}
          title="Food ordering is off"
          description="This property isn’t taking food orders here. Ask reception if you think that’s a mistake."
        />
      </div>
    )
  }

  const { categories, items } = await getTodaysMenu(session.tenantId)

  // The guest's order still in progress, if any: read-only, same table and
  // filters as the order page, so the menu can link to it.
  const { data: active } = await admin
    .from('food_orders')
    .select('id, order_ref, status')
    .eq('tenant_id', session.tenantId)
    .eq('occupant_id', session.occupantId)
    .in('status', ['placed', 'preparing', 'ready'])
    .order('placed_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const activeLabel: Record<string, string> = { placed: 'Sent to the kitchen', preparing: 'Being prepared', ready: 'Ready to collect' }

  return (
    <div>
      <PortalPageHeader title="Today’s menu" description="Order for pickup. Pay online or when you collect." />
      {active && (
        <Link
          href={`/occupant-portal/food/orders/${active.id}`}
          className={cn(
            'mb-4 flex min-h-14 items-center gap-3 rounded-xl border px-4 py-3 transition-colors duration-fast focus-visible:outline-offset-2',
            active.status === 'ready' ? 'border-success-border bg-success-subtle hover:bg-success-subtle/70' : 'border-border bg-surface hover:bg-surface-raised',
          )}
        >
          <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', active.status === 'ready' ? 'bg-surface text-success' : 'bg-prop-soft text-prop-text')}>
            <ChefHat className="size-[18px]" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium leading-5 text-text-primary">Your order {active.order_ref}</span>
            <span className="block text-[13px] leading-[18px] text-text-secondary">{activeLabel[active.status] ?? 'In progress'} · Track it</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-text-placeholder" aria-hidden="true" />
        </Link>
      )}
      <MenuGrid categories={categories} items={items} color={session.tenantColor} />
    </div>
  )
}
