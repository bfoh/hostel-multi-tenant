/** Server-safe helpers shared by the asset pages and the client table. */
const CONDITION_LABEL: Record<string, string> = {
  excellent: 'Excellent',
  good:      'Good',
  fair:      'Fair',
  poor:      'Poor',
}
export function categoryLabel(c: string) {
  return c.charAt(0).toUpperCase() + c.slice(1).replace(/_/g, ' ')
}

/** Condition is plain text, so it never competes with the status badge. */
export function Condition({ value }: { value: string }) {
  return <span className="text-sm text-text-secondary">{CONDITION_LABEL[value] ?? categoryLabel(value)}</span>
}
