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
  // The guest's orders still in progress: read-only, same table and filters
  // as the order page, so the menu can link to each one.
  const { data: activeRows } = await admin
    .from('food_orders')
    .select('id, order_ref, status')
    .eq('tenant_id', session.tenantId)
    .eq('occupant_id', session.occupantId)
    .in('status', ['placed', 'preparing', 'ready'])
    .order('placed_at', { ascending: false })
    .limit(3)
  const active = (activeRows ?? []) as { id: string; order_ref: string; status: string }[]
  // The same words as the steps on the order page.
  const stepWord: Record<string, string> = { placed: 'Placed', preparing: 'Preparing', ready: 'Ready' }

  return (
    <div>
      <PortalPageHeader title="Food" description="Today’s menu. Order for pickup, pay online or when you collect." />
      {active.length > 0 && (
        <section aria-label="Your orders in progress" className="mb-4 overflow-hidden rounded-xl border border-border bg-surface">
          <ul role="list" className="divide-y divide-border-muted">
            {active.map((o) => {
              const ready = o.status === 'ready'
              return (
                <li key={o.id}>
                  <Link
                    href={`/occupant-portal/food/orders/${o.id}`}
                    className={cn(
                      'flex min-h-14 items-center gap-3 px-4 py-3 transition-colors duration-fast focus-visible:outline-offset-[-2px]',
                      ready ? 'bg-success-subtle hover:bg-success-subtle/70' : 'hover:bg-surface-raised',
                    )}
                  >
                    <ChefHat className={cn('size-5 shrink-0', ready ? 'text-success' : 'text-text-secondary')} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium leading-5 text-text-primary">Order {o.order_ref}</span>
                      <span className={cn('block text-[13px] leading-[18px]', ready ? 'font-medium text-success' : 'text-text-secondary')}>
                        {stepWord[o.status] ?? 'In progress'}
                      </span>
                    </span>
                    <span className="shrink-0 text-[13px] font-medium text-prop-text">Track</span>
                    <ChevronRight className="size-4 shrink-0 text-text-placeholder" aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      <MenuGrid categories={categories} items={items} color={session.tenantColor} />
    </div>
  )
}
