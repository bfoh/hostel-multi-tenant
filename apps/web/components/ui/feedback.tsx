import * as React from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * EmptyState, ErrorState, Skeleton, Alert (Banner/InlineAlert) and Progress.
 *
 *   <EmptyState icon={<BedDouble/>} title="No bookings yet"
 *     description="Bookings from your page and walk-ins show up here."
 *     action={<Button asChild><Link href="/bookings/new">New booking</Link></Button>} />
 *   <ErrorState title="Couldn't load payments" retry={<Button variant="secondary" onClick={reset}>Try again</Button>} />
 *   <Skeleton className="h-4 w-40" />  ·  <SkeletonRows rows={6} />
 *   <Alert tone="warning" title="Trial ends in 3 days" action={<Button size="sm">Choose a plan</Button>}>…</Alert>
 *   <Progress value={64} label="Occupancy" />
 */

export function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
  align = 'center',
  size = 'md',
  className,
}: {
  icon?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  secondaryAction?: React.ReactNode
  /** left-aligned reads better on phones inside lists */
  align?: 'center' | 'start'
  /** sm for inside cards and table bodies */
  size?: 'sm' | 'md'
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3',
        align === 'center' ? 'items-center text-center' : 'items-start text-left',
        size === 'md' ? 'px-6 py-12 sm:py-16' : 'px-4 py-8',
        className,
      )}
    >
      {icon && (
        <div className="flex size-10 items-center justify-center rounded-full bg-surface-sunken text-text-tertiary [&_svg]:size-5" aria-hidden="true">
          {icon}
        </div>
      )}
      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-[15px] font-semibold text-text-primary">{title}</p>
        {description && <p className="text-sm text-text-secondary">{description}</p>}
      </div>
      {(action || secondaryAction) && (
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  )
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'This part of the page didn’t load. Try again, and if it keeps happening, contact support.',
  retry,
  reference,
  className,
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  retry?: React.ReactNode
  /** Error digest or request id people can quote */
  reference?: string
  className?: string
}) {
  return (
    <div role="alert" className={cn('flex flex-col items-center gap-3 px-6 py-12 text-center', className)}>
      <div className="flex size-10 items-center justify-center rounded-full bg-danger-subtle text-danger" aria-hidden="true">
        <AlertTriangle className="size-5" />
      </div>
      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-[15px] font-semibold text-text-primary">{title}</p>
        <p className="text-sm text-text-secondary">{description}</p>
        {reference && <p className="mt-1 text-xs text-text-tertiary">Reference: <span className="ref-number">{reference}</span></p>}
      </div>
      {retry && <div className="mt-1">{retry}</div>}
    </div>
  )
}

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cn('skeleton h-4', className)} {...props} />
}

/** Placeholder list rows while a table or list loads. */
export function SkeletonRows({ rows = 5, columns = 4, className }: { rows?: number; columns?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className={cn('divide-y divide-border-muted', className)}>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-4 px-4 py-3.5">
          {Array.from({ length: columns }).map((__, c) => (
            <Skeleton key={c} className={cn('h-3.5', c === 0 ? 'w-1/4' : c === columns - 1 ? 'ml-auto w-16' : 'w-1/6')} />
          ))}
        </div>
      ))}
    </div>
  )
}

const alertTones = {
  info: { box: 'border-info-border bg-info-subtle', icon: 'text-info', Icon: Info },
  success: { box: 'border-success-border bg-success-subtle', icon: 'text-success', Icon: CheckCircle2 },
  warning: { box: 'border-warning-border bg-warning-subtle', icon: 'text-warning', Icon: AlertTriangle },
  danger: { box: 'border-danger-border bg-danger-subtle', icon: 'text-danger', Icon: AlertCircle },
  neutral: { box: 'border-border bg-surface-raised', icon: 'text-text-secondary', Icon: Info },
}

export function Alert({
  tone = 'info',
  title,
  children,
  action,
  icon,
  variant = 'inline',
  className,
  role,
}: {
  tone?: keyof typeof alertTones
  title?: React.ReactNode
  children?: React.ReactNode
  action?: React.ReactNode
  icon?: React.ReactNode | false
  /** inline: rounded box in content · banner: full-width strip at the top of a page */
  variant?: 'inline' | 'banner'
  className?: string
  role?: 'alert' | 'status'
}) {
  const t = alertTones[tone]
  const Icon = t.Icon
  return (
    <div
      role={role ?? (tone === 'danger' ? 'alert' : 'status')}
      className={cn(
        'flex flex-col gap-3 border text-sm text-text-primary sm:flex-row sm:items-start',
        variant === 'inline' ? 'rounded-lg px-4 py-3' : 'border-x-0 border-t-0 px-4 py-2.5 sm:items-center sm:px-6',
        t.box,
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 gap-3">
        {icon !== false && <span className={cn('mt-0.5 shrink-0 [&_svg]:size-4', t.icon)} aria-hidden="true">{icon ?? <Icon />}</span>}
        <div className="min-w-0 flex-1">
          {title && <p className="font-semibold">{title}</p>}
          {children && <div className={cn('text-text-secondary', title && 'mt-0.5')}>{children}</div>}
        </div>
      </div>
      {action && <div className="flex shrink-0 items-center gap-2 pl-7 sm:pl-0">{action}</div>}
    </div>
  )
}

export function Progress({
  value,
  max = 100,
  label,
  showValue,
  tone = 'brand',
  size = 'md',
  className,
}: {
  value: number
  max?: number
  label?: React.ReactNode
  showValue?: boolean
  tone?: 'brand' | 'success' | 'warning' | 'danger'
  size?: 'sm' | 'md'
  className?: string
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  const id = React.useId()
  const fill = { brand: 'bg-brand', success: 'bg-success-solid', warning: 'bg-warning-solid', danger: 'bg-danger-solid' }[tone]
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {(label || showValue) && (
        <div className="flex items-baseline justify-between gap-3 text-[13px]">
          {label && <span id={id} className="text-text-secondary">{label}</span>}
          {showValue && <span className="num font-medium text-text-primary">{Math.round(pct)}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-labelledby={label ? id : undefined}
        className={cn('w-full overflow-hidden rounded-full bg-surface-sunken ring-1 ring-inset ring-border', size === 'sm' ? 'h-1.5' : 'h-2')}
      >
        <div className={cn('h-full rounded-full transition-[width] duration-slow ease-out', fill)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

/** Retry icon, re-exported for error boundaries */
export { RefreshCw }
