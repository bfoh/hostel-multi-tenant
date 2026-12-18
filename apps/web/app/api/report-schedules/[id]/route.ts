import { NextResponse, type NextRequest } from 'next/server'
import { headers } from 'next/headers'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { z } from 'zod'

import { canSeeRevenue } from '@/lib/auth/revenue-access'
import { computeNextRun } from '@/lib/reports/schedule-time'

const schema = z.object({
  name:         z.string().min(1).max(100).optional(),
  recipients:   z.array(z.string().email()).min(1).max(10).optional(),
  is_active:    z.boolean().optional(),
  frequency:    z.enum(['daily', 'weekly', 'monthly']).optional(),
  day_of_week:  z.number().int().min(0).max(6).optional(),
  day_of_month: z.number().int().min(1).max(28).optional(),
})

// PATCH /api/report-schedules/[id]
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const h = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  // Reports carry takings and guest details: owners and managers only.
  if (!canSeeRevenue(h.get('x-tenant-role'))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid input' }, { status: 422 })

  const supabase = await createTenantAdminClientFromHeaders()

  // A new frequency or day moves the next send to match it.
  const update: Record<string, unknown> = { ...parsed.data }
  const timing = parsed.data.frequency !== undefined || parsed.data.day_of_week !== undefined || parsed.data.day_of_month !== undefined
  if (timing) {
    const { data: current } = await supabase
      .from('report_schedules')
      .select('frequency, day_of_week, day_of_month')
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .maybeSingle()
    if (!current) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    update.next_run_at = computeNextRun(
      (parsed.data.frequency ?? current.frequency) as 'daily' | 'weekly' | 'monthly',
      parsed.data.day_of_week ?? current.day_of_week,
      parsed.data.day_of_month ?? current.day_of_month,
    ).toISOString()
  }

  const { data, error } = await supabase
    .from('report_schedules')
    .update(update as any)
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

// DELETE /api/report-schedules/[id]
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const h = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  // Reports carry takings and guest details: owners and managers only.
  if (!canSeeRevenue(h.get('x-tenant-role'))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const supabase = await createTenantAdminClientFromHeaders()
  const { error } = await supabase
    .from('report_schedules')
    .delete()
    .eq('id', id)
    .eq('tenant_id', tenantId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return new NextResponse(null, { status: 204 })
}
