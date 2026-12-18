/**
 * Human labels for amenity values. Older rows store keys ("study_desk",
 * "ac"); newer ones store the label itself ("Study desk"). Both read well.
 */
const KNOWN: Record<string, string> = {
  wifi: 'Wi-Fi',
  'wi-fi': 'Wi-Fi',
  ac: 'Air conditioning',
  aircon: 'Air conditioning',
  air_conditioning: 'Air conditioning',
  ensuite: 'Private bathroom',
  en_suite: 'Private bathroom',
  tv: 'TV',
  dstv: 'DStv',
  cctv: 'CCTV',
  water: 'Running water',
  fridge: 'Fridge',
  study_desk: 'Study desk',
  generator: 'Generator backup',
}

export function amenityLabel(value: string): string {
  const key = value.trim().toLowerCase()
  if (KNOWN[key]) return KNOWN[key]
  // Already a label ("Study desk", "24/7 security"): keep it as typed.
  if (/[A-Z ]/.test(value) && !value.includes('_')) return value
  const words = value.replace(/[_-]+/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}
