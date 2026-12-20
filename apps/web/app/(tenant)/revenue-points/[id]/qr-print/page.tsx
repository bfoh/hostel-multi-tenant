import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import QRCode from 'qrcode'
import { createAdminClient } from '@/lib/supabase/admin'
import { Download } from 'lucide-react'
import { PrintButton } from '@/components/invoices/print-button'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/input'
import { SaveFileLink } from '@/components/documents/save-file-link'

export const metadata: Metadata = { title: 'QR sheet' }
export const dynamic = 'force-dynamic'

interface PageProps {
  params:       Promise<{ id: string }>
  searchParams: Promise<{ copies?: string }>
}

export default async function QrPrintPage({ params, searchParams }: PageProps) {
  const { id }      = await params
  const sp          = await searchParams
  const copies      = Math.min(24, Math.max(1, parseInt(sp.copies ?? '6', 10) || 6))

  const h        = await headers()
  const tenantId = h.get('x-tenant-id')
  const host     = h.get('host') ?? 'localhost:3000'
  const proto    = host.includes('localhost') ? 'http' : 'https'
  const base     = process.env.NEXT_PUBLIC_APP_URL ?? `${proto}://${host}`
  if (!tenantId) notFound()

  const supabase = createAdminClient()

  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, name, slug, logo_url, primary_color')
    .eq('id', tenantId)
    .single()
  if (!tenant) notFound()

  const { data: point } = await supabase
    .from('revenue_points')
    .select('id, name, type, public_enabled')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!point) notFound()

  const type = (point as any).type as string
  const isRestaurant = type === 'restaurant' || type === 'cafeteria'
  const targetUrl = isRestaurant
    ? `${base}/order/${tenant.slug}`
    : `${base}/visit/${tenant.slug}/${id}`

  // Render the QR once to data URL (printed sheets re-use the same image)
  const qrDataUrl = await QRCode.toDataURL(targetUrl, {
    width: 600,
    margin: 1,
    errorCorrectionLevel: 'H',
    color: { dark: '#111111', light: '#FFFFFF' },
  })

  const brand = tenant.primary_color ?? '#173B42'
  const headline =
    isRestaurant ? 'Scan to order food'
  : type === 'gym'      ? 'Scan to enter the gym'
  : type === 'sports'   ? 'Scan to book the court'
  : type === 'laundry'  ? 'Scan to pay for laundry'
                        : 'Scan to pay'

  const sub =
    isRestaurant ? 'Eat in, take away or order ahead from your phone.'
                 : 'Pay by mobile money, card or bank transfer'

  const cards = Array.from({ length: copies })

  const pointName = String((point as any).name)

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="Print QR codes"
          breadcrumbs={[
            { label: 'Revenue points', href: '/revenue-points' },
            { label: pointName, href: `/revenue-points/${id}` },
            { label: 'QR codes' },
          ]}
          description={<>Cut these out and put them where customers will see them. The code opens <span className="break-all text-text-primary">{targetUrl.replace(/^https?:\/\//, '')}</span>.</>}
          actions={
            <>
              <Button variant="secondary" leadingIcon={<Download />} asChild>
                <SaveFileLink href={`/api/revenue-points/${id}/qr?size=1024`} filename={`qr-${(point as any).id}.png`}>Download image</SaveFileLink>
              </Button>
              <PrintButton />
            </>
          }
        />
        <form className="mb-6 flex items-center gap-2">
          <label htmlFor="qr-copies" className="text-sm text-text-secondary">Copies on the sheet</label>
          <NativeSelect id="qr-copies" name="copies" defaultValue={String(copies)} className="w-24">
            {[1, 2, 4, 6, 8, 12, 16, 24].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </NativeSelect>
          <Button type="submit" variant="secondary">Update</Button>
        </form>
      </div>

      <main className="max-w-5xl print:max-w-none">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-3">
          {cards.map((_, i) => (
            <div
              key={i}
              className="flex flex-col items-center gap-3 break-inside-avoid rounded-xl border border-border bg-white p-6 text-center text-[#111111]"
              style={{ pageBreakInside: 'avoid' }}
            >
              <div className="flex items-center gap-2">
                {tenant.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={tenant.logo_url} alt="" className="size-8 rounded-md object-cover" />
                ) : (
                  <div className="flex size-8 items-center justify-center rounded-md text-sm font-semibold text-white" style={{ background: brand }} aria-hidden="true">
                    {tenant.name[0]}
                  </div>
                )}
                <span className="text-sm font-semibold">{tenant.name}</span>
              </div>

              <h2 className="text-xl font-semibold leading-7">{headline}</h2>
              <p className="-mt-2 text-sm font-medium" style={{ color: brand }}>{pointName}</p>

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt={`QR code for ${pointName}`} className="size-56" />

              <p className="text-sm text-[#555555]">{sub}</p>
            </div>
          ))}
        </div>
      </main>

      <style>{`
        @media print {
          @page { margin: 12mm; }
          body { background: white !important; }
        }
      `}</style>
    </>
  )
}
