import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import QRCode from 'qrcode'
import { createAdminClient } from '@/lib/supabase/admin'
import { MenuEditor } from '@/components/food/menu-editor'
import { PublicUrlQR } from '@/components/food/public-url-qr'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = { title: 'Food menu' }

async function buildQrDataUrl(url: string): Promise<string | null> {
  try {
    return await QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 2, width: 320 })
  } catch {
    return null
  }
}

async function getAllMenuItems(admin: any, tenantId: string) {
  const rows: any[] = []
  const pageSize = 1000
  for (let from = 0; ; from += pageSize) {
    const { data } = await admin.from('menu_items')
      .select('id, category_id, name, description, price_pesewas, photo_url, is_available, is_sold_out, publish_date, sort_order')
      .eq('tenant_id', tenantId)
      .order('sort_order')
      .range(from, from + pageSize - 1)
    rows.push(...(data ?? []))
    if (!data || data.length < pageSize) break
  }
  return rows
}

export default async function FoodMenuPage() {
  const headersList = await headers()
  const tenantId = headersList.get('x-tenant-id')
  if (!tenantId) redirect('/login')

  const admin = createAdminClient() as any
  const [
    { data: tenant },
    { data: cats },
    items,
  ] = await Promise.all([
    admin.from('tenants')
      .select('slug, name, custom_domain, food_orders_enabled')
      .eq('id', tenantId).maybeSingle(),
    admin.from('menu_categories')
      .select('id, name, sort_order, is_active')
      .eq('tenant_id', tenantId).order('sort_order'),
    getAllMenuItems(admin, tenantId),
  ])

  const appUrl   = process.env.NEXT_PUBLIC_APP_URL ?? ''
  const slug     = tenant?.slug ?? ''
  const baseUrl  = tenant?.custom_domain ? `https://${tenant.custom_domain}` : appUrl
  const orderUrl = slug ? `${baseUrl}/order/${slug}` : ''
  const qrDataUrl = orderUrl && tenant?.food_orders_enabled
    ? await buildQrDataUrl(orderUrl)
    : null

  return (
    <div>
      <PageHeader
        title="Food menu"
        description="Dishes, prices and what’s available today. Changes save as you go."
        actions={
          <Button variant="secondary" asChild>
            <Link href="/food/orders">Open kitchen</Link>
          </Button>
        }
      />
      <MenuEditor
        initialCategories={cats ?? []}
        initialItems={items ?? []}
        aside={tenant?.food_orders_enabled && orderUrl
          ? <PublicUrlQR url={orderUrl} qrDataUrl={qrDataUrl} hostelName={tenant.name ?? 'Hostel'} />
          : undefined}
      />
    </div>
  )
}
