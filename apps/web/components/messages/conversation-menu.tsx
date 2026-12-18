'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MoreHorizontal, BellOff, Bell, Archive, ArchiveRestore, Pin, PinOff } from 'lucide-react'
import { IconButton } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

interface Props {
  conversationId: string
  state: {
    muted_until: string | null
    archived_at: string | null
    pinned_at:   string | null
  }
}

export function ConversationMenu({ conversationId, state }: Props) {
  const router = useRouter()
  const [busy, setBusy]     = useState(false)
  const [muted, setMuted]   = useState(!!state.muted_until && new Date(state.muted_until) > new Date())
  const [archived, setArch] = useState(!!state.archived_at)
  const [pinned, setPin]    = useState(!!state.pinned_at)

  async function act(body: Record<string, unknown>) {
    setBusy(true)
    try {
      await fetch(`/api/messages/conversations/${conversationId}/actions`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(body),
      })
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label="Conversation options" icon={<MoreHorizontal />} loading={busy} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem
          icon={pinned ? <PinOff /> : <Pin />}
          onSelect={() => { setPin(!pinned); act({ pin: !pinned }) }}
        >
          {pinned ? 'Unpin' : 'Pin to top'}
        </DropdownMenuItem>
        <DropdownMenuItem
          icon={muted ? <Bell /> : <BellOff />}
          onSelect={() => { setMuted(!muted); act({ mute_days: muted ? 0 : 7 }) }}
        >
          {muted ? 'Unmute' : 'Mute for 7 days'}
        </DropdownMenuItem>
        <DropdownMenuItem
          icon={archived ? <ArchiveRestore /> : <Archive />}
          onSelect={() => { setArch(!archived); act({ archive: !archived }) }}
        >
          {archived ? 'Unarchive' : 'Archive'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
