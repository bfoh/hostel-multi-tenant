'use client'

import { useState } from 'react'
import { Mail, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'

/** Same endpoint as before: POST /api/staff/:id/invite. */
export async function sendPortalAccess(staffId: string): Promise<string> {
  const res = await fetch(`/api/staff/${staffId}/invite`, { method: 'POST' })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? 'Failed')
  return data.message as string
}

export function InviteStaffButton({ staffId, hasEmail, hasAccount, compact }: {
  staffId: string
  hasEmail: boolean
  hasAccount: boolean
  compact?: boolean
}) {
  const [loading, setLoading] = useState(false)

  async function invite() {
    if (!hasEmail) {
      toast.error('No email address', 'Add an email address to this staff member first.')
      return
    }
    setLoading(true)
    try {
      const message = await sendPortalAccess(staffId)
      toast.success(hasAccount ? 'Portal access sent again' : 'Portal access sent', message)
    } catch (e: any) {
      toast.error('Couldn’t send portal access', e.message)
    } finally {
      setLoading(false)
    }
  }

  const label = hasAccount
    ? (compact ? 'Resend' : 'Resend portal access')
    : (compact ? 'Invite' : 'Send portal access')

  return (
    <Button
      variant="secondary"
      size={compact ? 'sm' : 'md'}
      loading={loading}
      onClick={invite}
      leadingIcon={hasAccount ? <RefreshCw /> : <Mail />}
    >
      {label}
    </Button>
  )
}
