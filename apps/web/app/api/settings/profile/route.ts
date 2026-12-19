import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { headers } from 'next/headers'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { requireTenantRole } from '@/lib/auth/tenant-role'
import { inGhana, isShortMapsLink, parseMapLocation } from '@/lib/map-location'
import { resolveShortMapsLink } from '@/lib/map-location-server'

const schema = z.object({
  name:           z.string().min(2).max(200),
  tagline:        z.string().max(200).optional().nullable(),
  contact_phone:  z.string().max(30).optional().nullable(),
  contact_email:  z.string().email().optional().nullable().or(z.literal('')),
  address_line1:  z.string().max(200).optional().nullable(),
  address_city:   z.string().max(100).optional().nullable(),
  address_region: z.string().max(100).optional().nullable(),
  website_url:    z.string().url().optional().nullable().or(z.literal('')),
  custom_domain:  z.string().max(253).optional().nullable().or(z.literal('')),
  // A Google Maps link or coordinates; '' or null clears the pin. Left out,
  // the pin stays as it is.
  map_location:   z.string().max(2000).optional().nullable(),
})

const PIN_HELP = 'Paste a Google Maps link to the property, or its coordinates, for example 5.6037, -0.1870.'

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 422 })

  const headersList = await headers()
  const tenantId = headersList.get('x-tenant-id')
  if (!tenantId) return NextResponse.json({ error: 'No tenant context' }, { status: 401 })

  const role = await requireTenantRole(tenantId, ['owner', 'manager'])
  if (role instanceof NextResponse) return role

  // Use admin client to bypass RLS — tenants table has no UPDATE policy for
  // user-scoped clients.
  const supabase = await createTenantAdminClientFromHeaders()

  // Normalise empty strings to null so optional fields (especially
  // custom_domain) don't pollute the column with '' and bypass the domain
  // format check that only fires when the value is truthy.
  const { map_location, ...fields } = parsed.data
  const normalised: Record<string, unknown> = Object.fromEntries(
    Object.entries(fields).map(([k, v]) => [k, v === '' ? null : v]),
  )

  if (map_location !== undefined) {
    const text = map_location?.trim() ?? ''
    if (!text) {
      normalised.latitude = null
      normalised.longitude = null
    } else {
      const pin = parseMapLocation(text) ?? (isShortMapsLink(text) ? await resolveShortMapsLink(text) : null)
      if (!pin) {
        const message = isShortMapsLink(text)
          ? 'That link didn’t give a location. Open it, press and hold on your property, and paste the coordinates Google Maps shows.'
          : `We couldn’t find a location in that. ${PIN_HELP}`
        return NextResponse.json({ error: message, field: 'map_location' }, { status: 422 })
      }
      if (!inGhana(pin)) {
        return NextResponse.json(
          { error: 'That point isn’t in Ghana. Check the link, or that the two numbers aren’t swapped.', field: 'map_location' },
          { status: 422 },
        )
      }
      normalised.latitude = pin.lat
      normalised.longitude = pin.lng
    }
  }

  const { error } = await (supabase.from('tenants') as any).update(normalised).eq('id', tenantId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true })
}
