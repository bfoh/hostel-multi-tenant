import * as React from 'react'
import { cn } from '@/lib/utils'

/**
 * Card — a bordered surface. No shadow (only floating things get one).
 *
 *   <Card>
 *     <CardHeader actions={<Button size="sm" variant="link">View all</Button>}>
 *       <CardTitle>Arrivals today</CardTitle>
 *       <CardDescription>3 guests</CardDescription>
 *     </CardHeader>
 *     <CardContent>…</CardContent>
 *     <CardFooter>…</CardFooter>
 *   </Card>
 *
 * `interactive` adds a hover border for clickable cards (wrap in a Link).
 * `flush` drops CardContent padding (tables and lists inside a card).
 * Padding is 16 px on phones and 20 px from 640 px, shared by the header,
 * content, footer and the first/last table cells, so left edges line up.
 */
const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean }>(
  ({ className, interactive, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'rounded-lg border border-border bg-surface',
        interactive && 'transition-colors duration-fast hover:border-border-strong hover:bg-surface-raised',
        className,
      )}
      {...props}
    />
  ),
)
Card.displayName = 'Card'

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { actions?: React.ReactNode }
>(({ className, actions, children, ...props }, ref) =>
  actions ? (
    <div ref={ref} className={cn('flex items-start justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5', className)} {...props}>
      <div className="flex min-w-0 flex-col gap-0.5">{children}</div>
      {/* Sits on the title's line; use variant="link" for "View all" so its text meets the right edge */}
      <div className="flex h-6 shrink-0 items-center gap-1">{actions}</div>
    </div>
  ) : (
    <div ref={ref} className={cn('flex flex-col gap-0.5 px-4 pt-4 sm:px-5 sm:pt-5', className)} {...props}>
      {children}
    </div>
  ),
)
CardHeader.displayName = 'CardHeader'

const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement> & { as?: 'h2' | 'h3' | 'h4' }>(
  ({ className, as: Tag = 'h3', ...props }, ref) => (
    <Tag ref={ref} className={cn('font-sans text-[15px] font-semibold leading-6 text-text-primary', className)} {...props} />
  ),
)
CardTitle.displayName = 'CardTitle'

const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => <p ref={ref} className={cn('text-[13px] leading-[18px] text-text-tertiary', className)} {...props} />,
)
CardDescription.displayName = 'CardDescription'

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { flush?: boolean }>(
  ({ className, flush, ...props }, ref) => <div ref={ref} className={cn(flush ? 'pt-3' : 'p-4 sm:p-5', className)} {...props} />,
)
CardContent.displayName = 'CardContent'

const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('flex items-center gap-2 border-t border-border-muted px-4 py-3 sm:px-5', className)} {...props} />
))
CardFooter.displayName = 'CardFooter'

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter }
