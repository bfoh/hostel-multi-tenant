'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/button'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

/** Same endpoint as before: DELETE /api/staff/:id. Returns true on success. */
export async function deleteStaff(staffId: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/staff/${staffId}`, { method: 'DELETE' })
    if (!res.ok) {
      const d = await res.json().catch(() => ({}))
      toast.error('Couldn’t remove staff member', d.error ?? 'Failed to delete')
      return false
    }
    return true
  } catch {
    toast.error('Couldn’t remove staff member', 'Failed to delete')
    return false
  }
}

export function useDeleteStaff() {
  const confirm = useConfirm()
  const router = useRouter()
  return async function run(staffId: string, staffName: string, after?: () => void) {
    const ok = await confirm({
      title: `Remove ${staffName}?`,
      description: 'Their staff record is deleted. Past payroll and attendance stay in your books.',
      confirmLabel: 'Remove',
      tone: 'danger',
    })
    if (!ok) return false
    const done = await deleteStaff(staffId)
    if (done) {
      toast.success(`${staffName} removed`)
      if (after) after()
      else router.refresh()
    }
    return done
  }
}

export function DeleteStaffButton({ staffId, staffName, label }: { staffId: string; staffName: string; label?: string }) {
  const [loading, setLoading] = useState(false)
  const run = useDeleteStaff()

  async function onClick() {
    setLoading(true)
    await run(staffId, staffName)
    setLoading(false)
  }

  if (label) {
    return (
      <Button variant="danger-outline" leadingIcon={<Trash2 />} loading={loading} onClick={onClick}>
        {label}
      </Button>
    )
  }
  return <IconButton label={`Remove ${staffName}`} icon={<Trash2 />} variant="danger-ghost" size="sm" loading={loading} onClick={onClick} />
}
