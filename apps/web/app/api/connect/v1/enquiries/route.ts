import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { handleConnect } from '@/lib/connect/auth'
import { ConnectError, connectOk, issuesOf } from '@/lib/connect/respond'

export const runtime = 'nodejs'

const query = z.object({
  since: z.string().datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
})

/**
 * GET /api/connect/v1/enquiries?since=&limit=
 * Website and marketplace enquiries, oldest first. The enquiry.created
 * webhook sends each one as it arrives.
 */
export async function GET(req: NextRequest) {
  return handleConnect(req, async (ctx) => {
    const q = query.safeParse(Object.fromEntries(req.nextUrl.searchParams.entries()))
    if (!q.success) throw new ConnectError(400, 'invalid_query', 'Check the query.', issuesOf(q.error))

    let builder = (createAdminClient() as any)
      .from('waiting_list')
      .select('id, contact_name, contact_phone, contact_email, preferred_check_in, category_id, message, status, created_at')
      .eq('tenant_id', ctx.tenantId)
      .eq('source', 'website')
      .order('created_at', { ascending: true })
      .limit(q.data.limit)
    if (q.data.since) builder = builder.gt('created_at', q.data.since)
    const { data, error } = await builder
    if (error) throw new Error(error.message)

    const enquiries = ((data ?? []) as any[]).map((e) => ({
      id: e.id,
      full_name: e.contact_name,
      phone: e.contact_phone,
      email: e.contact_email,
      preferred_move_in: e.preferred_check_in,
      room_type_id: e.category_id,
      message: e.message,
      status: e.status,
      created_at: e.created_at,
    }))
    return {
      response: connectOk({
        enquiries,
        next_since: enquiries.length === q.data.limit ? enquiries[enquiries.length - 1].created_at : null,
      }),
    }
  })
}
