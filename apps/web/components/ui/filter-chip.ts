import { cn } from '@/lib/utils'

/**
 * Class for filter chips rendered as <Link> (URL filters). Server-safe
 * (no 'use client'), so server pages can call it:
 *   <Link href="?status=unpaid" aria-current={on ? 'page' : undefined} className={filterChipClass(on)}>Unpaid</Link>
 */
export function filterChipClass(active?: boolean) {
  return cn(
    'inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium transition-colors duration-fast md:h-8',
    active
      ? 'border-brand bg-brand text-brand-fg'
      : 'border-border-strong bg-surface text-text-secondary hover:border-border-input hover:text-text-primary',
  )
}
