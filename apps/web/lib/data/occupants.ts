import { createAdminClient } from '@/lib/supabase/admin'
import { headers } from 'next/headers'
import { applySearchTerms, DEFAULT_LIST_PAGE_SIZE, normalisePage } from '@/lib/data/listing'

async function getTenantId(): Promise<string | null> {
  const h = await headers()
  return h.get('x-tenant-id')
}

export async function getOccupantsPage(search?: string, requestedPage = 1) {
  const tenantId = await getTenantId()
  if (!tenantId) return { rows: [], total: 0, page: 1, pageSize: DEFAULT_LIST_PAGE_SIZE }

  const supabase = createAdminClient()

  let query = supabase
    .from('occupants')
    .select(`
      id, first_name, last_name, other_names, phone, email, status, type,
      institution, student_id, programme, year_of_study, gender,
      photo_url, created_at,
      bookings(id, status, check_in_date, check_out_date, room:rooms(room_number))
    `, { count: 'exact' })
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })

  query = applySearchTerms(
    query,
    ['first_name', 'last_name', 'other_names', 'phone', 'alternate_phone', 'email', 'student_id'],
    search,
  )

  const page = normalisePage(requestedPage)
  const offset = (page - 1) * DEFAULT_LIST_PAGE_SIZE
  const { data, error, count } = await query.range(offset, offset + DEFAULT_LIST_PAGE_SIZE - 1)
  if (error) return { rows: [], total: 0, page, pageSize: DEFAULT_LIST_PAGE_SIZE }
  return { rows: data ?? [], total: count ?? 0, page, pageSize: DEFAULT_LIST_PAGE_SIZE }
}

export async function getOccupants(search?: string) {
  return (await getOccupantsPage(search)).rows
}

export async function getOccupantById(id: string) {
  const tenantId = await getTenantId()
  if (!tenantId) return null

  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('occupants')
    .select(`
      id, first_name, last_name, other_names, phone, alternate_phone, email,
      status, type, gender, date_of_birth, national_id_type, national_id_number,
      photo_url, institution, student_id, programme, year_of_study, semester,
      home_address, region_of_origin, emergency_contact, notes,
      user_id, id_verified, id_verified_at, id_rejection_notes,
      created_at, updated_at,
      bookings(
        id, booking_ref, status, payment_status, check_in_date, check_out_date,
        final_amount, paid_amount, source, created_at,
        room:rooms(room_number, block, category:room_categories(name))
      )
    `)
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()

  if (error) return null
  return data
}
