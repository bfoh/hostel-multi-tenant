import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { AlertTriangle } from 'lucide-react'

import { cn } from '@/lib/utils'
import { getStatus, PRIORITY_MAP, type PriorityLevel, type StatusTone } from '@/lib/status'

/**
 * Badge, StatusBadge, PriorityIndicator and CountBadge.
 *
 *   <StatusBadge status={booking.status} />          one mapping for the whole app (lib/status.ts)
 *   <StatusBadge status="open" domain="period" />    domain-specific meaning
 *   <Badge tone="info">Hotel</Badge>                  free label
 *   <PriorityIndicator level="urgent" />             bars + text, not a pill
 *   <CountBadge count={3} />                          nav and tab counts
 *
 * Every tone passes AA as text on its tint. Status badges carry a dot so
 * colour is never the only signal (the label says it too).
 */

const toneClasses: Record<StatusTone, string> = {
  success: 'bg-success-subtle text-success',
  info: 'bg-info-subtle text-info',
  warning: 'bg-warning-subtle text-warning',
  danger: 'bg-danger-subtle text-danger',
  neutral: 'bg-neutral-subtle text-neutral',
  brand: 'bg-brand-subtle text-brand',
}

const dotClasses: Record<StatusTone, string> = {
  success: 'bg-success-solid',
  info: 'bg-info-solid',
  warning: 'bg-warning-solid',
  danger: 'bg-danger-solid',
  neutral: 'bg-neutral-solid',
  brand: 'bg-brand',
}

const badgeVariants = cva(
  'inline-flex h-[22px] w-fit max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-[13px] font-medium leading-none',
  {
    variants: {
      variant: {
        default: toneClasses.neutral,
        brand: toneClasses.brand,
        success: toneClasses.success,
        danger: toneClasses.danger,
        warning: toneClasses.warning,
        info: toneClasses.info,
        accent: 'bg-accent-subtle text-warning',
        outline: 'border border-border-strong bg-surface text-text-secondary',
        // Legacy status variants (prefer <StatusBadge status=…/>)
        confirmed: toneClasses.info,
        pending: toneClasses.warning,
        cancelled: toneClasses.neutral,
        checked_in: toneClasses.success,
        checked_out: toneClasses.neutral,
        clean: toneClasses.success,
        dirty: toneClasses.danger,
        inspecting: toneClasses.warning,
        out_of_order: toneClasses.danger,
      },
      size: {
        sm: 'h-[22px] px-2 text-[13px]',
        md: 'h-6 px-2.5 text-[13px]',
      },
    },
    defaultVariants: { variant: 'default', size: 'sm' },
  },
)

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {
  /** A 12 px icon before the label (event types). Replaces the dot. */
  icon?: React.ReactNode
  /** One badge everywhere: status tones (success, info, warning, danger) carry a dot by default,
   *  on every screen size; neutral and brand labels don't. Pass dot={false} to drop it. */
  dot?: boolean
  /** Shortcut for the tone variants */
  tone?: StatusTone
}

function Badge({ className, variant, size, tone, dot, icon, children, ...props }: BadgeProps) {
  const v = variant ?? (tone === 'neutral' ? 'default' : tone) ?? 'default'
  const key = String(v)
  const toneVariants = ['success', 'info', 'warning', 'danger', 'brand']
  const dotTone: StatusTone = tone ?? (toneVariants.includes(key) ? (key as StatusTone) : getStatus(key).tone)
  const showDot = !icon && (dot ?? !['default', 'brand', 'outline', 'accent', 'cancelled', 'checked_out'].includes(key))
  return (
    <span className={cn(badgeVariants({ variant: v, size }), className)} {...props}>
      {showDot && <span className={cn('size-1.5 shrink-0 rounded-full', dotClasses[dotTone])} aria-hidden="true" />}
      {icon && <span className="inline-flex shrink-0 [&>svg]:size-3" aria-hidden="true">{icon}</span>}
      {/* An icon passed as a child still sits on the line (svg is display:block by default) */}
      <span className="truncate [&>svg]:mr-1 [&>svg]:inline-block [&>svg]:size-3 [&>svg]:align-[-1px]">{children}</span>
    </span>
  )
}

export interface StatusBadgeProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  status: string | null | undefined
  /** e.g. "period", "asset" for statuses whose meaning differs */
  domain?: string
  /** Override the mapped label */
  label?: React.ReactNode
  size?: 'sm' | 'md'
  /** Hide the dot (dense tables with many badges) */
  noDot?: boolean
}

function StatusBadge({ status, domain, label, size, noDot, className, ...props }: StatusBadgeProps) {
  const def = getStatus(status, domain)
  return (
    <span className={cn(badgeVariants({ size }), toneClasses[def.tone], className)} {...props}>
      {!noDot && <span className={cn('size-1.5 shrink-0 rounded-full', dotClasses[def.tone])} aria-hidden="true" />}
      <span className="truncate">{label ?? def.label}</span>
    </span>
  )
}

/** Priority as signal bars plus a word. Not a pill, so it doesn't compete
 *  with the status badge on the same row. */
function priorityKey(level: PriorityLevel | string | null | undefined): PriorityLevel {
  const k = String(level ?? '').toLowerCase()
  return k in PRIORITY_MAP ? (k as PriorityLevel) : 'normal'
}

/** The priority mark alone. Each level has its own shape, so colour is never
 *  the only difference: 1, 2 and 3 bars for Low, Normal and High, and a
 *  warning triangle for Urgent. */
function PriorityIcon({ level, className }: { level: PriorityLevel | string | null | undefined; className?: string }) {
  const key = priorityKey(level)
  const def = PRIORITY_MAP[key]
  if (key === 'urgent') {
    return <AlertTriangle className={cn('size-3.5 shrink-0 text-danger', className)} strokeWidth={2.25} aria-hidden="true" />
  }
  const color = def.tone === 'warning' ? 'bg-warning-solid' : 'bg-neutral-solid'
  return (
    <span className={cn('flex h-3 shrink-0 items-end gap-[2px]', className)} aria-hidden="true">
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          className={cn('w-[3px] rounded-[1px]', i <= def.bars ? color : 'bg-border-strong')}
          style={{ height: `${4 + i * 2.5}px` }}
        />
      ))}
    </span>
  )
}

/** Priority as its mark plus a word ("Low", "Normal", "High", "Urgent"). Not a
 *  pill, so it doesn't compete with the status badge on the same row.
 *  'medium' (stored in some tables) reads "Normal". */
function PriorityIndicator({ level, className, hideLabel }: { level: PriorityLevel | string | null | undefined; className?: string; hideLabel?: boolean }) {
  const key = priorityKey(level)
  const def = PRIORITY_MAP[key]
  const text = def.tone === 'danger' ? 'text-danger' : def.tone === 'warning' ? 'text-warning' : 'text-text-secondary'
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium', key === 'urgent' && 'font-semibold', text, className)}>
      <PriorityIcon level={key} />
      <span className={cn(hideLabel && 'sr-only')}>{def.label}</span>
    </span>
  )
}

/** Small count pill for nav items and tabs: "12", "99+". */
function CountBadge({ count, tone = 'neutral', className }: { count: number; tone?: 'neutral' | 'brand' | 'danger'; className?: string }) {
  if (!count) return null
  return (
    <span
      className={cn(
        'num inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold leading-none',
        tone === 'neutral' && 'bg-surface-sunken text-text-secondary',
        tone === 'brand' && 'bg-brand text-brand-fg',
        tone === 'danger' && 'bg-danger text-danger-fg',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}

export { Badge, StatusBadge, PriorityIndicator, PriorityIcon, CountBadge, badgeVariants }
