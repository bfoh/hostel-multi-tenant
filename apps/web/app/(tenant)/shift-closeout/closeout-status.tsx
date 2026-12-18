import { StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'

// lib/status has no "submitted"/"flagged" yet; map close-out states onto its tones.
const MAP: Record<string, { status: string; label: string }> = {
  approved:  { status: 'completed', label: 'Approved' },
  flagged:   { status: 'overdue',   label: 'Flagged' },
  pending:   { status: 'pending',   label: 'Awaiting review' },
  submitted: { status: 'pending',   label: 'Awaiting review' },
}

export function CloseoutStatus({ status }: { status: string | null | undefined }) {
  const m = MAP[status ?? ''] ?? { status: status ?? '', label: undefined }
  return <StatusBadge status={m.status} label={m.label} />
}

/** Over/short with a true minus. Balanced shows as a word, not a dash. */
export function Discrepancy({ value, className }: { value: number | null | undefined; className?: string }) {
  const v = Number(value ?? 0)
  if (v === 0) return <span className={`text-text-tertiary ${className ?? ''}`}>Balanced</span>
  return (
    <span className={className}>
      <Money value={v} sign="always" tone={v < 0 ? 'negative' : 'default'} className="font-medium" />
      <span className="ml-1.5 text-[13px] text-text-tertiary">{v < 0 ? 'short' : 'over'}</span>
    </span>
  )
}
