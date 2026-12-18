'use client'

import { useEffect, useState } from 'react'
import { Home, CalendarCheck, Wallet, Store, Menu } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { BottomTabBar } from '@/components/ui/mobile-nav'
import { setUnreadTotal } from '@/components/owner-mobile/unread-store'
import { MOBILE_TABBAR_CLASS } from '@/components/owner-mobile/mobile-shell'

/**
 * Owner phone tab bar. Stays visible on wide screens too (the owner app is a
 * centred phone column there), so the bar never disappears mid-session.
 * The unread count (messages live under More) is fetched exactly as before.
 */
export function OwnerMobileBottomNav({ userId }: { userId: string }) {
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function refresh() {
      try {
        const res = await fetch('/api/messages/conversations', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        const total = Array.isArray(data)
          ? data.reduce((s: number, i: any) => s + (i.unread_count ?? 0), 0)
          : 0
        if (!cancelled) { setUnreadCount(total); setUnreadTotal(total) }
      } catch {
        // ignore
      }
    }
    refresh()
    const sb = createClient()
    const ch = sb.channel(`owner-mobile-unread:${userId}`)
      .on('postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'messages' },
          () => refresh())
      .on('postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'conversation_participants',
            filter: `user_id=eq.${userId}` },
          () => refresh())
      .subscribe()
    return () => { cancelled = true; sb.removeChannel(ch) }
  }, [userId])

  return (
    <BottomTabBar
      aria-label="Owner"
      className={MOBILE_TABBAR_CLASS}
      items={[
        { href: '/owner-mobile',          label: 'Today',    icon: <Home />,          exact: true },
        { href: '/owner-mobile/bookings', label: 'Bookings', icon: <CalendarCheck /> },
        { href: '/owner-mobile/finance',  label: 'Finance',  icon: <Wallet /> },
        { href: '/owner-mobile/listing',  label: 'Listing',  icon: <Store /> },
        { href: '/owner-mobile/more',     label: 'More',     icon: <Menu />, badge: unreadCount || undefined },
      ]}
    />
  )
}
