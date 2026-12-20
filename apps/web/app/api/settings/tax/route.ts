import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { headers } from 'next/headers'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { requireTenantRole } from '@/lib/auth/tenant-role'
import { invalidRequest } from '@/lib/api/invalid'

const id = z.string().trim().max(40).transform((v) => v || null).nullable().optional()

const schema = z.object({
  tin: id,
  is_vat_registered: z.boolean(),
  vat_reg_number: id,
  charges_tourism_levy: z.boolean(),
  gta_license_number: id,
}).refine((d) => !d.is_vat_registered || !!d.tin, {
  message: 'A VAT-registered business must enter its TIN.',
  path: ['tin'],
})

/** Tax settings for invoices: TIN, VAT registration, Tourism Levy. */
export async function PATCH(req: NextRequest) {
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    const tinIssue = parsed.error.issues.find((i) => i.path[0] === 'tin' && i.code === 'custom')
    if (tinIssue) return NextResponse.json({ error: tinIssue.message, field: 'tin' }, { status: 422 })
    return invalidRequest(parsed.error)
  }

  const tenantId = (await headers()).get('x-tenant-id')
  if (!tenantId) return NextResponse.json({ error: 'No tenant context' }, { status: 401 })
  const role = await requireTenantRole(tenantId, ['owner', 'manager'])
  if (role instanceof NextResponse) return role

  const supabase = await createTenantAdminClientFromHeaders()
  const { error } = await (supabase.from('tenants') as any).update(parsed.data).eq('id', tenantId)
  if (error) {
    console.error('[settings/tax]', error.message)
    return NextResponse.json({ error: 'The tax settings couldn’t be saved. Try again.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
