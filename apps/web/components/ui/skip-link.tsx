import { cn } from '@/lib/utils'

/** First focusable element in each app shell: jumps keyboard users past the
 *  sidebar and top bar to the page's <main id="main">. Hidden until focused. */
export function SkipLink({ href = '#main', className }: { href?: string; className?: string }) {
  return (
    <a
      href={href}
      className={cn(
        'sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-[calc(0.75rem+env(safe-area-inset-top))] focus:z-[100] focus:inline-flex focus:h-11 focus:items-center focus:rounded-md focus:bg-surface focus:px-4 focus:text-sm focus:font-medium focus:text-text-primary focus:shadow-lg',
        className,
      )}
    >
      Skip to content
    </a>
  )
}
