import { createClient } from '@/lib/supabase/server'
import { createTenantAdminClient } from '@/lib/supabase/tenant-admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { HkTaskBoard } from '@/components/housekeeping/hk-task-board'
import type { HkTask } from '@/components/housekeeping/hk-task-row'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/**
 * A housekeeper's home: their open cleaning tasks first. The same reads and
 * the same board (and actions) as /housekeeping, opened on "Mine".
 */
export async function MyTasksToday() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return null
  const admin = createTenantAdminClient(tenantId)

  const [{ data: tasks }, myStaffId] = await Promise.all([
    admin
      .from('housekeeping_tasks')
      .select(`
        id, status, priority, due_by, notes, source, created_at,
        rooms(id, room_number, block),
        staff_profiles(id, first_name, last_name)
      `)
      .not('status', 'in', '("done","skipped")')
      .order('due_by', { ascending: true, nullsFirst: false })
      .order('priority')
      .limit(30),
    (async () => {
      const auth = await createClient()
      const { data: { user } } = await auth.auth.getUser()
      if (!user) return null
      const { data } = await admin.from('staff_profiles').select('id').eq('user_id', user.id).maybeSingle()
      return (data as { id: string } | null)?.id ?? null
    })().catch(() => null),
  ])

  return <HkTaskBoard tasks={(tasks ?? []) as unknown as HkTask[]} myStaffId={myStaffId} defaultMine />
}

export function MyTasksTodaySkeleton() {
  return (
    <Card aria-hidden="true">
      <CardHeader>
        <CardTitle as="h2">Cleaning tasks</CardTitle>
        <CardDescription>Loading your rooms…</CardDescription>
      </CardHeader>
      <div className="flex flex-col gap-3 px-4 pb-4 sm:px-5">
        {[0, 1, 2].map((k) => (
          <Skeleton key={k} className="h-16 w-full rounded-md" />
        ))}
      </div>
    </Card>
  )
}
