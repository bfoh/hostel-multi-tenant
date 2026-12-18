'use client'

import Link from 'next/link'
import { Mail, MoreHorizontal, Pencil, RefreshCw, Trash2, User } from 'lucide-react'
import { IconButton } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from '@/components/ui/toaster'
import { sendPortalAccess } from './invite-staff-button'
import { useDeleteStaff } from './delete-staff-button'

export function StaffRowMenu({
  staffId,
  staffName,
  hasEmail,
  hasAccount,
}: {
  staffId: string
  staffName: string
  hasEmail: boolean
  hasAccount: boolean
}) {
  const remove = useDeleteStaff()

  async function invite() {
    if (!hasEmail) {
      toast.error('No email address', `Add an email address for ${staffName} first.`)
      return
    }
    try {
      const message = await sendPortalAccess(staffId)
      toast.success(hasAccount ? 'Portal access sent again' : 'Portal access sent', message)
    } catch (e: any) {
      toast.error('Couldn’t send portal access', e.message)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={`Actions for ${staffName}`} icon={<MoreHorizontal />} size="sm" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/staff/${staffId}`}><User /><span className="flex-1">View profile</span></Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/staff/${staffId}/edit`}><Pencil /><span className="flex-1">Edit details</span></Link>
        </DropdownMenuItem>
        <DropdownMenuItem icon={hasAccount ? <RefreshCw /> : <Mail />} onSelect={invite}>
          {hasAccount ? 'Resend portal access' : 'Send portal access'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem tone="danger" icon={<Trash2 />} onSelect={() => remove(staffId, staffName)}>
          Remove
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
