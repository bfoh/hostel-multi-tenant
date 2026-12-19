import { describe, expect, it } from 'vitest'
import { formatLatLng, inGhana, isShortMapsLink, mapsDirectionsUrl, parseMapLocation, storedPin } from '@/lib/map-location'

describe('parseMapLocation', () => {
  it('reads the coordinates Google Maps shows when you press a spot', () => {
    expect(parseMapLocation('5.6037, -0.1870')).toEqual({ lat: 5.6037, lng: -0.187 })
    expect(parseMapLocation(' 6.6745 -1.5716 ')).toEqual({ lat: 6.6745, lng: -1.5716 })
    expect(parseMapLocation('5.60370012345,-0.18700098765')).toEqual({ lat: 5.6037, lng: -0.187001 })
  })

  it('reads degrees, minutes and seconds', () => {
    const p = parseMapLocation(`5°36'13.3"N 0°11'13.2"W`)!
    expect(p.lat).toBeCloseTo(5.603694, 5)
    expect(p.lng).toBeCloseTo(-0.187, 5)
    const q = parseMapLocation('6°40′28″N, 1°34′18″W')!
    expect(q.lat).toBeCloseTo(6.674444, 5)
    expect(q.lng).toBeCloseTo(-1.571667, 5)
  })

  it('prefers the dropped pin over where the map was centred', () => {
    const url = 'https://www.google.com/maps/place/Abrempong+Hostel/@6.6801,-1.5650,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d6.6812345!4d-1.5634567!16s'
    expect(parseMapLocation(url)).toEqual({ lat: 6.681235, lng: -1.563457 })
  })

  it('reads @lat,lng and query links', () => {
    expect(parseMapLocation('https://www.google.com/maps/@5.65,-0.18,15z')).toEqual({ lat: 5.65, lng: -0.18 })
    expect(parseMapLocation('https://www.google.com/maps/search/?api=1&query=5.65,-0.18')).toEqual({ lat: 5.65, lng: -0.18 })
    expect(parseMapLocation('https://maps.google.com/?q=5.65,-0.18')).toEqual({ lat: 5.65, lng: -0.18 })
    expect(parseMapLocation('https://www.google.com/maps/place/5.65,-0.18')).toEqual({ lat: 5.65, lng: -0.18 })
    expect(parseMapLocation('https://www.google.com/maps/search/5.650000,+-0.180000')).toEqual({ lat: 5.65, lng: -0.18 })
  })

  it('looks inside Google cookie-page links', () => {
    const wrapped = 'https://consent.google.com/m?continue=' + encodeURIComponent('https://www.google.com/maps/place/X/data=!3d5.1!4d-1.2')
    expect(parseMapLocation(wrapped)).toEqual({ lat: 5.1, lng: -1.2 })
  })

  it('returns null when there are no coordinates', () => {
    expect(parseMapLocation('')).toBeNull()
    expect(parseMapLocation('Ayeduase, Kumasi')).toBeNull()
    expect(parseMapLocation('https://maps.app.goo.gl/AbCdEf123')).toBeNull()
    expect(parseMapLocation('https://www.google.com/maps/place/Some+Hostel/data=!4m2!3m1!1s0x0:0x1')).toBeNull()
    expect(parseMapLocation('95, 10')).toBeNull()
    expect(parseMapLocation('5.6, 200')).toBeNull()
  })
})

describe('helpers', () => {
  it('spots shortened Maps links only', () => {
    expect(isShortMapsLink('https://maps.app.goo.gl/AbCdEf123')).toBe(true)
    expect(isShortMapsLink('https://goo.gl/maps/AbC')).toBe(true)
    expect(isShortMapsLink('https://goo.gl/other')).toBe(false)
    expect(isShortMapsLink('https://example.com/maps')).toBe(false)
    expect(isShortMapsLink('5.6, -0.1')).toBe(false)
  })

  it('knows roughly where Ghana is', () => {
    expect(inGhana({ lat: 5.6037, lng: -0.187 })).toBe(true) // Accra
    expect(inGhana({ lat: 10.785, lng: -0.851 })).toBe(true) // Bolgatanga
    expect(inGhana({ lat: -0.187, lng: 5.6037 })).toBe(false) // swapped
    expect(inGhana({ lat: 6.5244, lng: 3.3792 })).toBe(false) // Lagos
  })

  it('formats and links', () => {
    expect(formatLatLng({ lat: 5.6037, lng: -0.187 })).toBe('5.603700, -0.187000')
    expect(mapsDirectionsUrl({ lat: 5.6, lng: -0.1 })).toBe('https://www.google.com/maps/dir/?api=1&destination=5.6,-0.1')
    expect(storedPin(5.6, -0.1)).toEqual({ lat: 5.6, lng: -0.1 })
    expect(storedPin(5.6, null)).toBeNull()
  })
})
