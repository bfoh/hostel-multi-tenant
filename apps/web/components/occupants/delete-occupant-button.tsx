'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MoreHorizontal, Pencil, Trash2, UserRound } from 'lucide-react'

import { IconButton } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

/**
 * Row actions for an occupant: open, edit, and delete behind a confirm.
 * (Kept under its old name; it used to be a bare delete icon.)
 */
export function DeleteOccupantButton({ occupantId, occupantName }: { occupantId: string; occupantName: string }) {
  const router = useRouter()
  const confirm = useConfirm()

  async function doDelete() {
    const ok = await confirm({
      title: `Delete ${occupantName}?`,
      description: 'This also deletes their bookings, payment records, documents and portal login. It can’t be undone.',
      confirmLabel: 'Delete occupant',
      tone: 'danger',
    })
    if (!ok) return
    try {
      const res = await fetch(`/api/occupants/${occupantId}`, { method: 'DELETE' })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        toast.error('Couldn’t delete the occupant', d.error ?? 'Failed to delete')
        return
      }
      toast.success(`${occupantName} deleted`)
      router.refresh()
    } catch {
      toast.error('Couldn’t delete the occupant', 'Failed to delete')
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton size="sm" label={`Actions for ${occupantName}`} icon={<MoreHorizontal />} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/occupants/${occupantId}`}><UserRound />View profile</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/occupants/${occupantId}/edit`}><Pencil />Edit</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem tone="danger" icon={<Trash2 />} onSelect={doDelete}>
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
