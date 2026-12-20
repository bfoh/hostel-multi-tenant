import Link from 'next/link'
import { Activity, BarChart3, CalendarDays, CalendarPlus, DollarSign, HardHat, Sparkles, UserPlus } from 'lucide-react'

/**
 * Phone-only top of Home (under 640 px): a dark welcome card in the
 * sidebar's black and teal, then four shortcuts for the jobs done several
 * times a day. Wider screens keep the page header.
 */
export function PhoneWelcome({
  greeting,
  date,
  firstName,
  showMoney,
}: {
  greeting: string
  date: string
  firstName: string | null
  /** Owners and managers: Payments and Reports. Other staff: Cleaning and Repairs. */
  showMoney: boolean
}) {
  const shortcuts = [
    { href: '/ops', label: 'Today', icon: Activity },
    { href: '/bookings/calendar', label: 'Calendar', icon: CalendarDays },
    ...(showMoney
      ? [
          { href: '/payments', label: 'Payments', icon: DollarSign },
          { href: '/reports', label: 'Reports', icon: BarChart3 },
        ]
      : [
          { href: '/housekeeping', label: 'Cleaning', icon: Sparkles },
          { href: '/maintenance', label: 'Repairs', icon: HardHat },
        ]),
  ]

  return (
    <div className="flex flex-col gap-3 sm:hidden">
      <section
        aria-label="Welcome"
        className="on-dark relative isolate overflow-hidden rounded-2xl bg-sidebar-bg px-5 pb-5 pt-6 text-white shadow-[0_12px_32px_-12px_rgb(10_10_9/0.45)]"
      >
        {/* Soft teal light from the top right, the same family as the menu */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(90%_80%_at_100%_0%,hsl(var(--color-brand-on-dark)/0.28),transparent_62%),radial-gradient(70%_60%_at_0%_100%,hsl(var(--color-brand-on-dark)/0.10),transparent_70%)]"
        />
        <p className="text-[13px] font-medium text-sidebar-text">{date}</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-8 tracking-[-0.02em] text-white">
          {greeting}
          {firstName ? <span className="text-brand-on-dark">, {firstName}</span> : null}
        </h1>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Link
            href="/bookings/new"
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-white text-[15px] font-semibold text-[#0A0A09] transition-transform active:scale-[0.98]"
          >
            <CalendarPlus className="size-[18px]" aria-hidden="true" />
            New booking
          </Link>
          <Link
            href="/occupants/new"
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-white/10 text-[15px] font-medium text-white ring-1 ring-inset ring-white/15 transition-transform active:scale-[0.98]"
          >
            <UserPlus className="size-[18px]" aria-hidden="true" />
            Add occupant
          </Link>
        </div>
      </section>

      <nav aria-label="Shortcuts" className="grid grid-cols-4 gap-2">
        {shortcuts.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-surface px-1 pb-2.5 pt-3 text-center transition-colors active:bg-surface-raised"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-brand-subtle text-brand-text">
              <Icon className="size-[18px]" aria-hidden="true" />
            </span>
            <span className="text-xs font-medium text-text-primary">{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  )
}
