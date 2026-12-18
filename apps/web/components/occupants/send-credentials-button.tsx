'use client'

import Link from 'next/link'
import { KeyRound, MoreHorizontal, Pencil, RefreshCw } from 'lucide-react'

import { IconButton } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from '@/components/ui/toaster'

/**
 * Profile overflow menu: send (or resend) guest-portal access, and Edit on
 * phones where the header keeps one button. Results come back as toasts.
 */
export function SendCredentialsButton({ occupantId, hasEmail, hasAccount, includeEdit = false }: {
  occupantId: string
  hasEmail: boolean
  hasAccount: boolean
  includeEdit?: boolean
}) {
  async function send() {
    if (!hasEmail) {
      toast.warning('Add an email address first', 'Portal access is sent by email.')
      return
    }
    const id = toast.info('Sending portal access…')
    try {
      const res = await fetch(`/api/occupants/${occupantId}/send-credentials`, { method: 'POST' })
      const data = await res.json()
      toast.dismiss(id)
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      toast.success(data.message ?? 'Portal access sent')
    } catch (e: any) {
      toast.dismiss(id)
      toast.error('Couldn’t send portal access', e?.message)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton variant="secondary" label="More actions" icon={<MoreHorizontal />} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {includeEdit && (
          <>
            <DropdownMenuItem asChild>
              <Link href={`/occupants/${occupantId}/edit`}><Pencil />Edit details</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem icon={hasAccount ? <RefreshCw /> : <KeyRound />} onSelect={send}>
          {hasAccount ? 'Resend portal access' : 'Send portal access'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
