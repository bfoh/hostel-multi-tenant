'use client'

import { usePathname } from 'next/navigation'
import { LinkTabs } from '@/components/ui/tabs'

const ITEMS = [
  { href: '/staff', label: 'Team' },
  { href: '/staff/attendance', label: 'Attendance' },
  { href: '/staff/leave', label: 'Leave' },
  { href: '/staff/shifts', label: 'Shifts' },
  { href: '/staff/performance', label: 'Performance' },
  { href: '/staff/payroll', label: 'Payroll' },
]

/** Sections of the Staff area, shown under each staff page's title. */
export function StaffNav({ className }: { className?: string }) {
  const pathname = usePathname() ?? '/staff'
  const active =
    ITEMS.slice(1).find((i) => pathname === i.href || pathname.startsWith(i.href + '/'))?.href ?? '/staff'
  return <LinkTabs aria-label="Staff sections" items={ITEMS} active={active} className={className} />
}
