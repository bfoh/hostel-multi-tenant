/** Display helpers shared by the staff pages. */

export function humanize(value: string | null | undefined): string {
  if (!value) return ''
  const s = value.replace(/[_-]+/g, ' ').trim()
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
}

/** "Manager", or "Receptionist · Front desk" — never the same word twice. */
export function roleLine(jobTitle: string | null | undefined, department: string | null | undefined): string {
  const title = jobTitle?.trim() ?? ''
  const dept = humanize(department)
  if (!title) return dept
  if (!dept || dept.toLowerCase() === title.toLowerCase()) return title
  return `${title} · ${dept}`
}

export function employmentLabel(type: string | null | undefined): string {
  return humanize(type ?? 'full_time')
}

/** The last `count` months, newest first, as YYYY-MM with a readable label. */
export function recentMonths(current: string, count = 12) {
  const now = new Date()
  const out: { value: string; label: string }[] = []
  for (let i = 0; i < count; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 15))
    out.push({
      value: d.toISOString().slice(0, 7),
      label: d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    })
  }
  if (current && !out.some((m) => m.value === current)) {
    const d = new Date(`${current}-15T12:00:00Z`)
    if (!Number.isNaN(d.getTime())) {
      out.push({ value: current, label: d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) })
    }
  }
  return out
}
