import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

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
  'inline-flex h-5 max-w-full items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-medium leading-none',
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
        sm: 'h-5 px-2 text-xs',
        md: 'h-6 px-2.5 text-[13px]',
      },
    },
    defaultVariants: { variant: 'default', size: 'sm' },
  },
)

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {
  dot?: boolean
  /** Shortcut for the tone variants */
  tone?: StatusTone
}

function Badge({ className, variant, size, tone, dot, children, ...props }: BadgeProps) {
  const v = variant ?? (tone === 'neutral' ? 'default' : tone) ?? 'default'
  const dotTone: StatusTone = tone ?? ((['success', 'info', 'warning', 'danger', 'brand'] as string[]).includes(String(v)) ? (v as StatusTone) : 'neutral')
  return (
    <span className={cn(badgeVariants({ variant: v, size }), className)} {...props}>
      {dot && <span className={cn('size-1.5 shrink-0 rounded-full', dotClasses[dotTone])} aria-hidden="true" />}
      <span className="truncate">{children}</span>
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
function PriorityIndicator({ level, className, hideLabel }: { level: PriorityLevel | string; className?: string; hideLabel?: boolean }) {
  const def = PRIORITY_MAP[(level as PriorityLevel)] ?? PRIORITY_MAP.normal
  const color = def.tone === 'danger' ? 'bg-danger-solid' : def.tone === 'warning' ? 'bg-warning-solid' : 'bg-neutral-solid'
  const text = def.tone === 'danger' ? 'text-danger' : def.tone === 'warning' ? 'text-warning' : 'text-text-secondary'
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium', text, className)}>
      <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn('w-[3px] rounded-[1px]', i <= def.bars ? color : 'bg-border-strong')}
            style={{ height: `${4 + i * 2.5}px` }}
          />
        ))}
      </span>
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
        'num inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold leading-none',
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

export { Badge, StatusBadge, PriorityIndicator, CountBadge, badgeVariants }
