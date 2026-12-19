/**
 * Room numbers for "N rooms like this, starting at X" in onboarding.
 *
 *   roomNumbers('101', 3)  → ['101', '102', '103']
 *   roomNumbers('A1', 3)   → ['A1', 'A2', 'A3']
 *   roomNumbers('G-01', 3) → ['G-01', 'G-02', 'G-03']   (zero padding kept)
 *   roomNumbers('Rose', 1) → ['Rose']
 *   roomNumbers('Rose', 3) → ['Rose 1', 'Rose 2', 'Rose 3']
 *
 * Shared by the wizard (to preview and check for clashes) and the
 * /api/onboarding/complete route (which creates the rooms).
 */
export const MAX_ROOMS_PER_TYPE = 200
export const MAX_ROOM_TYPES = 8

export function roomNumbers(start: string, count: number): string[] {
  const first = start.trim()
  const n = Math.max(0, Math.min(MAX_ROOMS_PER_TYPE, Math.floor(count)))
  if (!first || n === 0) return []
  if (n === 1) return [first]

  const m = first.match(/^(.*?)(\d+)$/)
  if (!m) return Array.from({ length: n }, (_, i) => `${first} ${i + 1}`)

  const [, prefix, digits] = m
  const base = parseInt(digits, 10)
  const width = digits.length
  return Array.from({ length: n }, (_, i) => `${prefix}${String(base + i).padStart(width, '0')}`)
}

/** The first room number that appears twice across all types, if any. */
export function firstClash(lists: string[][]): string | null {
  const seen = new Set<string>()
  for (const list of lists) {
    for (const num of list) {
      const key = num.toLowerCase()
      if (seen.has(key)) return num
      seen.add(key)
    }
  }
  return null
}

/** "101", "101 and 102", "101 to 110" */
export function describeRange(nums: string[]): string {
  if (nums.length === 0) return ''
  if (nums.length === 1) return nums[0]
  if (nums.length === 2) return `${nums[0]} and ${nums[1]}`
  return `${nums[0]} to ${nums[nums.length - 1]}`
}
