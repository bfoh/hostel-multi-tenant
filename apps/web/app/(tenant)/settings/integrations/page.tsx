import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { IntegrationsClient } from '@/components/settings/integrations-client'
import { DEFAULT_CONNECT_SETTINGS } from '@/lib/connect/settings'
import { todayISO } from '@/lib/pricing/rate-overrides'

export const metadata: Metadata = { title: 'Integrations' }

/**
 * Settings → Integrations: connect the property's own management system
 * (Beddilo Connect): API keys, who manages rooms, room type codes, bookings
 * waiting for that system, and a log of its calls.
 */
export default async function IntegrationsPage() {
  const role = (await headers()).get('x-tenant-role')
  if (role !== 'owner' && role !== 'manager') {
    return (
      <div className="max-w-3xl">
        <h1 className="text-2xl font-bold text-text-primary">Integrations</h1>
        <p className="mt-2 text-sm text-text-secondary">Only owners and managers can connect other systems.</p>
      </div>
    )
  }

  const supabase = (await createTenantAdminClientFromHeaders()) as any
  const today = todayISO()
  const [settings, keys, roomTypes, requests, waiting, nights, endpoints] = await Promise.all([
    supabase.from('connect_settings').select('inventory_source, system_name, ack_timeout_minutes').maybeSingle(),
    supabase.from('connect_api_keys').select('id, name, key_prefix, created_at, last_used_at, revoked_at').order('created_at', { ascending: false }),
    supabase.from('room_categories').select('id, name, external_code, is_active').order('sort_order'),
    supabase.from('connect_requests').select('id, method, path, status, summary, created_at').order('created_at', { ascending: false }).limit(50),
    supabase
      .from('bookings')
      .select('id, booking_ref, check_in_date, check_out_date, created_at, occupants(first_name, last_name), room_categories(name)')
      .eq('connect_status', 'pending')
      .in('status', ['pending_payment', 'pending_confirmation', 'confirmed'])
      .order('created_at')
      .limit(20),
    supabase.from('category_inventory').select('stay_date', { count: 'exact', head: true }).gte('stay_date', today).eq('closed', false),
    supabase.from('webhook_endpoints').select('id', { count: 'exact', head: true }).eq('is_active', true),
  ])

  // Before migration 156 is applied the tables don't exist yet.
  const ready = !settings.error && !keys.error

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Integrations</h1>
        <p className="mt-0.5 text-sm text-text-secondary">
          Connect the booking or management system you already use. It can set your prices, offers and rooms free on Beddilo, and every Beddilo booking goes straight into it.
        </p>
      </div>
      {ready ? (
        <IntegrationsClient
          initialSettings={settings.data ?? DEFAULT_CONNECT_SETTINGS}
          initialKeys={keys.data ?? []}
          roomTypes={roomTypes.data ?? []}
          requests={requests.data ?? []}
          waiting={waiting.data ?? []}
          openNights={nights.count ?? 0}
          webhookCount={endpoints.count ?? 0}
        />
      ) : (
        <p className="rounded-xl border border-border bg-surface-raised px-4 py-3 text-sm text-text-secondary">
          Integrations are being set up. Try again shortly.
        </p>
      )}
    </div>
  )
}
