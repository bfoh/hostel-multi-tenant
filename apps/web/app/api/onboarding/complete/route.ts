import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { getServerTenantId } from '@/lib/auth/tenant'
import { invalidateTenantCache } from '@/lib/tenant/resolve'
import { tenantHost, bareRootDomain, type BusinessType } from '@/lib/tenant/host-classification'
import { onboardingLimiter, enforceRateLimit } from '@/lib/rate-limit'
import { roomNumbers, firstClash, MAX_ROOM_TYPES, MAX_ROOMS_PER_TYPE } from '@/lib/onboarding/room-numbers'

const roomKind = z.enum(['single', 'double', 'triple', 'quad', 'dormitory', 'suite', 'studio', 'shared'])
const rateUnit = z.enum(['night', 'week', 'month', 'semester'])
const roomTypeSchema = z.object({
  name:              z.string().trim().min(1).max(80),
  type:              roomKind,
  capacity:          z.number().int().min(1).max(20),
  base_rate:         z.number().int().positive(),   // pesewas
  rate_unit:         rateUnit,
  image_urls:        z.array(z.string().url()).max(12).optional(),
  room_count:        z.number().int().min(1).max(MAX_ROOMS_PER_TYPE),
  first_room_number: z.string().trim().min(1).max(16),
})

const schema = z.object({
  // Optional: wizard passes this after self-provisioning (cookie not set yet)
  tenantId:      z.string().uuid().optional(),

  // Step 1: Identity
  name:          z.string().min(2).max(120),
  slug:          z.string().min(2).max(40).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens only'),
  custom_domain: z.string().max(253).regex(/^([a-z0-9-]+\.)+[a-z]{2,}$/, 'Invalid domain').optional().nullable(),
  tagline:       z.string().max(200).optional().nullable(),
  contact_phone: z.string().max(30).optional().nullable(),
  contact_email: z.string().email().optional().nullable(),
  address_city:  z.string().max(100).optional().nullable(),
  address_region:z.string().max(100).optional().nullable(),
  currency:      z.string().max(10).optional().default('GHS'),
  timezone:      z.string().max(60).optional().default('Africa/Accra'),

  // Step 2: Branding
  primary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().nullable(),
  logo_url:      z.string().url().optional().nullable(),
  hero_image_url: z.string().url().optional().nullable(),

  // Step 3: Room types. The wizard sends room_types; the single-type
  // fields below are the older shape, still accepted.
  room_types: z.array(roomTypeSchema).min(1).max(MAX_ROOM_TYPES).optional(),
  category_name: z.string().min(1).max(80).optional(),
  category_type: roomKind.optional(),
  base_rate:     z.number().int().positive().optional(),   // pesewas
  rate_unit:     rateUnit.optional(),
  capacity:      z.number().int().min(1).max(20).optional(),
  room_number: z.string().min(1).max(20).optional(),
  block:       z.string().max(50).optional().nullable(),
  floor:       z.number().int().min(0).max(100).optional().nullable(),
  room_image_urls: z.array(z.string().url()).max(12).optional(),
})

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(onboardingLimiter, request, 'complete')
  if (limited) return limited

  const body   = await request.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 422 })
  }

  // Resolve tenant + user (user needed for selected_plan from metadata)
  const supabaseAuth = await createClient()
  const { data: { user } } = await supabaseAuth.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })

  let tenantId = await getServerTenantId() ?? parsed.data.tenantId ?? null

  if (!tenantId) {
    const admin = createAdminClient()
    const { data: m } = await admin
      .from('tenant_members')
      .select('tenant_id')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle()
    tenantId = m?.tenant_id ?? null
  }

  // Carry the plan the user picked on the landing page into the tenant row.
  // Billing page autosubscribe flow consumes it.
  const rawSelected = user?.user_metadata?.selected_plan as string | undefined
  const selectedPlan =
    rawSelected && ['starter', 'growth', 'hotel_starter', 'hotel_growth', 'trial'].includes(rawSelected)
      ? rawSelected
      : null

  const rawInterval = user?.user_metadata?.selected_interval as string | undefined
  const selectedInterval =
    rawInterval && ['monthly', 'quarterly', 'biannual', 'annual'].includes(rawInterval)
      ? rawInterval
      : null

  if (!tenantId) return NextResponse.json({ error: 'No tenant context' }, { status: 401 })

  const supabase = createAdminClient()

  // The tenant id can come from the request body, so this is the real
  // authorization gate for the service-role writes below. Renaming the
  // property, changing its URL and adding room types is for its owner or a
  // manager, not any member (same check as /api/onboarding/logo).
  const { data: membership } = await supabase
    .from('tenant_members')
    .select('role')
    .eq('tenant_id', tenantId)
    .eq('user_id', user.id)
    .eq('is_active', true)
    .maybeSingle() as { data: { role: string } | null }
  if (!membership) return NextResponse.json({ error: 'Not a member of this tenant' }, { status: 403 })
  if (!['owner', 'manager'].includes(membership.role)) {
    return NextResponse.json({ error: 'Insufficient role' }, { status: 403 })
  }

  const d = parsed.data

  // Check slug uniqueness (if changed from current)
  const { data: existing } = await supabase
    .from('tenants')
    .select('slug, custom_domain, business_type')
    .eq('id', tenantId)
    .single()

  if (existing && existing.slug !== d.slug) {
    const { data: slugTaken } = await supabase
      .from('tenants').select('id').eq('slug', d.slug).neq('id', tenantId).maybeSingle()
    if (slugTaken) return NextResponse.json({ error: 'slug_taken', message: 'That URL is already taken' }, { status: 409 })
  }

  // Check custom_domain uniqueness (if set and changed)
  if (d.custom_domain && d.custom_domain !== existing?.custom_domain) {
    const { data: domainTaken } = await supabase
      .from('tenants').select('id').eq('custom_domain', d.custom_domain).neq('id', tenantId).maybeSingle()
    if (domainTaken) return NextResponse.json({ error: 'domain_taken', message: 'That domain is already registered to another hostel' }, { status: 409 })
  }

  // Room types to create: the wizard's list, or the older one-type shape.
  const types = d.room_types ?? (
    d.category_name && d.category_type && d.base_rate && d.rate_unit && d.room_number
      ? [{
          name: d.category_name, type: d.category_type, capacity: d.capacity ?? 1,
          base_rate: d.base_rate, rate_unit: d.rate_unit, image_urls: d.room_image_urls ?? [],
          room_count: 1, first_room_number: d.room_number,
        }]
      : null
  )
  if (!types) return NextResponse.json({ error: 'Add at least one room type.' }, { status: 422 })
  const numbersByType = types.map((t) => roomNumbers(t.first_room_number, t.room_count))
  const clash = firstClash(numbersByType)
  if (clash) {
    return NextResponse.json({ error: 'room_clash', room: clash, message: `Room ${clash} is used twice. Change where the numbers start.` }, { status: 422 })
  }
  const legacyBlock = d.room_types ? '' : (d.block?.trim() || '')
  const legacyFloor = d.room_types ? null : (d.floor ?? null)

  // 1. Room types and their rooms first, so a failure never leaves a
  //    property marked as set up with nothing to book. Undone on failure.
  const createdCategoryIds: string[] = []
  async function undo() {
    if (!createdCategoryIds.length) return
    await supabase.from('rooms').delete().eq('tenant_id', tenantId!).in('category_id', createdCategoryIds)
    await (supabase.from('room_categories') as any).delete().eq('tenant_id', tenantId!).in('id', createdCategoryIds)
  }

  for (const [i, t] of types.entries()) {
    const { data: category, error: catErr } = await (supabase.from('room_categories') as any)
      .insert({
        tenant_id:  tenantId,
        name:       t.name,
        type:       t.type,
        base_rate:  t.base_rate,
        rate_unit:  t.rate_unit,
        capacity:   t.capacity,
        amenities:  [],
        image_urls: t.image_urls ?? [],
        is_active:  true,
        sort_order: i + 1,
      })
      .select('id')
      .single()
    if (catErr || !category) { await undo(); return NextResponse.json({ error: catErr?.message ?? 'Could not save room type' }, { status: 500 }) }
    createdCategoryIds.push(category.id)

    const { error: roomErr } = await supabase
      .from('rooms')
      .insert(numbersByType[i].map((room_number) => ({
        tenant_id:           tenantId!,
        category_id:         category.id,
        room_number,
        block:               legacyBlock,
        floor:               legacyFloor,
        status:              'available' as const,
        housekeeping_status: 'clean' as const,
      })))
    if (roomErr) {
      await undo()
      const dup = roomErr.code === '23505'
      return NextResponse.json(
        dup ? { error: 'room_clash', message: 'One of these room numbers already exists. Change where the numbers start.' } : { error: roomErr.message },
        { status: dup ? 409 : 500 },
      )
    }
  }

  // 2. Update tenant profile + branding, and mark setup done.
  // Cast to any: generated types lag new columns (selected_plan, trial_ends_at).
  const { error: tenantErr } = await (supabase.from('tenants') as any)
    .update({
      name:                 d.name,
      slug:                 d.slug,
      tagline:              d.tagline ?? null,
      contact_phone:        d.contact_phone ?? null,
      contact_email:        d.contact_email ?? null,
      address_city:         d.address_city ?? null,
      address_region:       d.address_region ?? null,
      currency:             d.currency ?? 'GHS',
      timezone:             d.timezone ?? 'Africa/Accra',
      primary_color:        d.primary_color ?? null,
      logo_url:             d.logo_url ?? null,
      hero_image_url:       d.hero_image_url ?? null,
      custom_domain:        d.custom_domain ?? null,
      onboarding_completed: true,
      ...(selectedPlan ? { selected_plan: selectedPlan } : {}),
      ...(selectedInterval ? { selected_interval: selectedInterval } : {}),
    })
    .eq('id', tenantId)

  if (tenantErr) { await undo(); return NextResponse.json({ error: tenantErr.message }, { status: 500 }) }

  // Bust Redis cache so branding picked during onboarding applies immediately
  const rootDomain = bareRootDomain(process.env.NEXT_PUBLIC_APP_DOMAIN)
  const businessType = (existing?.business_type ?? 'hostel') as BusinessType
  await invalidateTenantCache(tenantHost(d.slug, businessType, rootDomain))
  if (d.custom_domain) await invalidateTenantCache(d.custom_domain)

  return NextResponse.json({ ok: true, slug: d.slug, rooms_created: numbersByType.flat().length, selected_plan: selectedPlan, selected_interval: selectedInterval })
}
