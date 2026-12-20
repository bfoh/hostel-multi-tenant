import { NextResponse, type NextRequest } from 'next/server'
import { renderToBuffer } from '@react-pdf/renderer'
import { headers } from 'next/headers'
import React, { createElement } from 'react'

import { getInvoiceById } from '@/lib/data/invoices'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { InvoicePDF } from '@/components/invoices/invoice-pdf'
import { documentLinkFromRequest } from '@/lib/documents/link'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id }  = await params
  // A signed link (phone app, guest portal) stands in for the session. The
  // middleware has set x-tenant-id from it; check the two agree.
  const link    = await documentLinkFromRequest(req)
  if (link && (await headers()).get('x-tenant-id') !== link.tenantId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const inv     = await getInvoiceById(id)
  if (!inv) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 })

  const headersList = await headers()
  const tenantId    = headersList.get('x-tenant-id')

  // Defaults
  let hostelName    = 'Your Property'
  let hostelTagline: string | null = null
  let hostelAddress: string | null = null
  let hostelPhone:   string | null = null
  let hostelEmail:   string | null = null
  let logoUrl:       string | null = null
  let tin:           string | null = null
  let vatRegNumber:  string | null = null
  let isVatRegistered = false
  let chargesTourismLevy = false
  let gtaLicence: string | null = null

  if (tenantId) {
    // Admin client so a stale JWT can't blank out the tenant header
    const supabase = await createTenantAdminClientFromHeaders()
    const { data: tenant } = await supabase
      .from('tenants')
      .select('*')
      .eq('id', tenantId)
      .single()

    if (tenant) {
      hostelName     = tenant.name
      hostelTagline  = tenant.tagline ?? null
      hostelPhone    = tenant.contact_phone ?? null
      hostelEmail    = tenant.contact_email ?? null
      logoUrl        = tenant.logo_url ?? null
      tin            = tenant.tin ?? null
      vatRegNumber   = tenant.vat_reg_number ?? null
      isVatRegistered = tenant.is_vat_registered ?? false
      chargesTourismLevy = (tenant as any).charges_tourism_levy === true
      gtaLicence = (tenant as any).gta_license_number ?? null
      hostelAddress  = [tenant.address_line1, tenant.address_city].filter(Boolean).join(', ') || null
    }
  }

  const occupant = Array.isArray(inv.occupant) ? inv.occupant[0] : inv.occupant
  const room     = Array.isArray(inv.room)     ? inv.room[0]     : inv.room
  const cat      = Array.isArray(room?.category) ? room?.category[0] : room?.category
  // booking_payments.status enum: 'pending' | 'success' | 'failed' | 'reversed'
  const payments = (inv.booking_payments ?? []).filter((p: any) => p.status === 'success')

  try {
    const pdfBuffer = await renderToBuffer(
      createElement(InvoicePDF, {
        inv: {
          ...inv,
          invoice_number: (inv as any).invoice_number ?? null,
          vat_amount:     (inv as any).vat_amount     ?? 0,
          nhil_amount:    (inv as any).nhil_amount    ?? 0,
          getfund_amount: (inv as any).getfund_amount ?? 0,
        },
        occupant:     occupant ?? null,
        room:         room     ?? null,
        categoryName: (cat as any)?.name ?? 'Standard',
        payments,
        charges: Array.isArray(inv.booking_charges) ? inv.booking_charges : [],
        hostelName,
        hostelTagline,
        hostelAddress,
        hostelPhone,
        hostelEmail,
        logoUrl,
        tin,
        vatRegNumber,
        isVatRegistered,
        chargesTourismLevy,
        gtaLicence,
      }) as React.ReactElement<any>
    )

    const filename = `invoice-${(inv as any).invoice_number ?? inv.booking_ref}.pdf`

    return new NextResponse(pdfBuffer as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type':        'application/pdf',
        // inline: phone browsers show it, with their own save and share.
        'Content-Disposition': `inline; filename="${filename}"`,
        'Content-Length':      pdfBuffer.length.toString(),
      },
    })
  } catch (err) {
    console.error('[GET /api/invoices/[id]/pdf]', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'PDF generation failed' },
      { status: 500 },
    )
  }
}
