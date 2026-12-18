import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { KeysClient } from '@/components/security/keys-client'

export const metadata: Metadata = { title: 'Keys' }

export default async function KeysPage() {
  const supabase = await createTenantAdminClientFromHeaders()

  const [keys, { data: rooms }] = await Promise.all([
    getAllKeys(supabase),
    supabase
      .from('rooms')
      .select('id, room_number, block')
      .eq('status', 'available')
      .order('room_number'),
  ])

  return <KeysClient initialKeys={keys as any} rooms={(rooms ?? []) as any} />
}

async function getAllKeys(supabase: any) {
  const rows: any[] = []
  const pageSize = 1000
  for (let from = 0; ; from += pageSize) {
    const { data } = await supabase
      .from('room_keys')
      .select(`
        *,
        rooms(room_number, block),
        bookings(booking_ref),
        occupants(first_name, last_name)
      `)
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1)
    rows.push(...(data ?? []))
    if ((data ?? []).length < pageSize) break
  }
  return rows
}
