import { type NextRequest, NextResponse } from 'next/server'
import { headers } from 'next/headers'

import { createClient } from '@/lib/supabase/server'
import { buildExport, EXPORT_ENTITIES, type ExportEntity } from '@/lib/reports/export-csv'

export async function GET(req: NextRequest) {
  const h = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = req.nextUrl
  const requested = searchParams.get('entity') ?? 'bookings'
  const from      = searchParams.get('from') ?? ''
  const to        = searchParams.get('to') ?? ''

  // An unknown entity has always produced an empty file.
  if (!(EXPORT_ENTITIES as readonly string[]).includes(requested)) {
    return new NextResponse('', {
      headers: {
        'Content-Type':        'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${requested.replace(/[^a-z0-9_-]/gi, '')}-export.csv"`,
      },
    })
  }

  const supabase = await createClient()
  const { csv, filename } = await buildExport(supabase, tenantId, requested as ExportEntity, { from, to })
  return new NextResponse(csv, {
    headers: {
      'Content-Type':        'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
