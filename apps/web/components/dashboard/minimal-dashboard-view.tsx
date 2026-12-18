import Link from 'next/link'
import { Tag, ArrowRight } from 'lucide-react'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { ListRow } from '@/components/ui/list-row'
import { Money } from '@/components/ui/money'
import { createAdminClient } from '@/lib/supabase/admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { RecentBookings } from '@/components/dashboard/recent-bookings'

async function getCategorySummary() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return []

  const admin = createAdminClient()
  const { data } = await admin
    .from('room_categories')
    .select('id, name, base_rate, rate_unit')
    .eq('tenant_id', tenantId)
    .eq('is_active', true)
    .order('sort_order')
  return data ?? []
}

/**
 * Rendered instead of the full dashboard for a tenant whose trial ended
 * without subscribing (status='trial_expired'). Room-price editing and a
 * read-only bookings view are the two things that stay live — everything
 * else is gated in middleware.ts's minimal-dashboard allow-list.
 */
export async function MinimalDashboardView({ tenantName }: { tenantName: string }) {
  const categories = await getCategorySummary()

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={tenantName} description="Your trial has ended" />

      <Alert
        tone="warning"
        title="Your trial has ended"
        action={
          <Button asChild size="sm" trailingIcon={<ArrowRight />} className="max-md:h-11 hide-in-app">
            <Link href="/settings/billing">Reactivate your subscription</Link>
          </Button>
        }
      >
        Your hostel stays listed on the Beddilo marketplace and guests can still find and book it.
        <span className="hide-in-app"> Subscribe to unlock the full management dashboard again: staff, occupants,
        maintenance, accounting and more.</span>
      </Alert>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="overflow-hidden lg:col-span-3">
          <CardHeader
            className="pb-3 sm:pb-3"
            actions={
              <Button asChild variant="ghost" size="sm" className="max-md:h-11">
                <Link href="/rooms/categories">Edit prices</Link>
              </Button>
            }
          >
            <CardTitle as="h2">Room prices</CardTitle>
          </CardHeader>
          {categories.length === 0 ? (
            <EmptyState size="sm" icon={<Tag />} title="No room types yet" description="Add a room type to set its price." />
          ) : (
            <ul role="list" className="divide-y divide-border-muted border-t border-border-muted">
              {categories.map((c: any) => (
                <ListRow
                  key={c.id}
                  title={c.name}
                  trailing={<><Money value={c.base_rate} /> <span className="font-normal text-text-tertiary">/ {c.rate_unit}</span></>}
                />
              ))}
            </ul>
          )}
        </Card>
        <div className="min-w-0 lg:col-span-2">
          <RecentBookings />
        </div>
      </div>
    </div>
  )
}
