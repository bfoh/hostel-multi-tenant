'use client'

import { useEffect, useState } from 'react'
import { Home, CalendarCheck, ClipboardList, MessageCircle, Menu, Wrench } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { BottomTabBar } from '@/components/ui/mobile-nav'
import { setUnreadTotal } from '@/components/owner-mobile/unread-store'
import { MOBILE_TABBAR_CLASS } from '@/components/owner-mobile/mobile-shell'

/**
 * Staff phone tab bar. Stays visible on wide screens (centred phone column).
 * The unread count is fetched exactly as before and shown on Messages.
 */
/** Roles that clean rooms get "Tasks"; front desk and others only see repairs there. */
const CLEANING_ROLES = ['housekeeper', 'manager', 'owner']

export function StaffMobileBottomNav({ userId, role }: { userId: string; role?: string | null }) {
  const repairsOnly = !!role && !CLEANING_ROLES.includes(role)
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
    const ch = sb.channel(`staff-mobile-unread:${userId}`)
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
      aria-label="Staff"
      className={MOBILE_TABBAR_CLASS}
      items={[
        { href: '/staff-mobile',          label: 'Today',    icon: <Home />,          exact: true },
        { href: '/staff-mobile/bookings', label: 'Bookings', icon: <CalendarCheck /> },
        repairsOnly
          ? { href: '/staff-mobile/tasks', label: 'Repairs', icon: <Wrench /> }
          : { href: '/staff-mobile/tasks', label: 'Tasks',   icon: <ClipboardList /> },
        { href: '/staff-mobile/messages', label: 'Messages', icon: <MessageCircle />, badge: unreadCount || undefined },
        { href: '/staff-mobile/more',     label: 'More',     icon: <Menu /> },
      ]}
    />
  )
}
