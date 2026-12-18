'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'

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

/** Row actions for a room type: edit, and delete behind a confirm. */
export function DeleteCategoryButton({ id, name, redirectTo }: { id: string; name: string; /** Used on the edit page: go back to the list after deleting */ redirectTo?: string }) {
  const router = useRouter()
  const confirm = useConfirm()

  async function handleDelete() {
    const ok = await confirm({
      title: `Delete “${name}”?`,
      description: 'Room types that rooms still use can’t be deleted. This can’t be undone.',
      confirmLabel: 'Delete room type',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/room-categories/${id}`, { method: 'DELETE' })
    if (res.ok) {
      toast.success(`${name} deleted`)
      if (redirectTo) router.push(redirectTo)
      router.refresh()
    } else {
      const body = await res.json().catch(() => null)
      toast.error('Couldn’t delete the room type', body?.error ?? 'Delete failed')
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton variant={redirectTo ? 'secondary' : 'ghost'} label={redirectTo ? 'More actions' : `Actions for ${name}`} icon={<MoreHorizontal />} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {!redirectTo && (
          <>
            <DropdownMenuItem asChild>
              <Link href={`/rooms/categories/${id}/edit`}><Pencil />Edit</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem tone="danger" icon={<Trash2 />} onSelect={handleDelete}>
          {redirectTo ? 'Delete room type' : 'Delete'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
