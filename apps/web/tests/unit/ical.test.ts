/**
 * Calendar sync building blocks: reading other sites' iCal feeds, writing
 * Beddilo's own, and refusing links that point inside private networks.
 */
import { describe, expect, it } from 'vitest'
import { ICalError, parseICal } from '@/lib/ical/parse'
import { buildICal, fullRanges } from '@/lib/ical/build'
import { checkCalendarUrl, isPrivateAddress, normaliseCalendarUrl } from '@/lib/ical/fetch'

const TODAY = '2027-01-05'
const cal = (...events: string[]) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Test//EN', ...events, 'END:VCALENDAR'].join('\r\n')
const ev = (...lines: string[]) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT'].join('\r\n')

describe('parseICal', () => {
  it('reads Airbnb-style all-day reservations and blocked dates', () => {
    const text = cal(
      ev('DTSTAMP:20270101T000000Z', 'DTSTART;VALUE=DATE:20270110', 'DTEND;VALUE=DATE:20270113', 'SUMMARY:Reserved', 'UID:abc@airbnb.com',
        'DESCRIPTION:Reservation URL: https://www.airbnb.com/hosting/reservations/details/HM123\\nPhone Number (Last 4 Digits): 1234'),
      ev('DTSTART;VALUE=DATE:20270201', 'DTEND;VALUE=DATE:20270205', 'SUMMARY:Airbnb (Not available)', 'UID:def@airbnb.com'),
    )
    expect(parseICal(text, TODAY)).toEqual([
      { uid: 'abc@airbnb.com', starts_on: '2027-01-10', ends_on: '2027-01-13', summary: 'Reserved' },
      { uid: 'def@airbnb.com', starts_on: '2027-02-01', ends_on: '2027-02-05', summary: 'Airbnb (Not available)' },
    ])
  })

  it('handles folded lines, LF endings, timed events, DURATION and missing ends', () => {
    const text = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'UID:very-long-uid-that-is-',
      ' folded@booking.com',
      'DTSTART:20270120T140000Z',
      'DTEND:20270122T110000Z',
      'SUMMARY:CLOSED - Not available',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:dur',
      'DTSTART;VALUE=DATE:20270301',
      'DURATION:P3D',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:same-day',
      'DTSTART:20270210T090000Z',
      'DTEND:20270210T170000Z',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:single',
      'DTSTART;VALUE=DATE:20270401',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n')
    expect(parseICal(text, TODAY).map((b) => [b.uid, b.starts_on, b.ends_on])).toEqual([
      // Checks out at 11:00 on the 22nd: the nights of the 20th and 21st; the 22nd is free.
      ['very-long-uid-that-is-folded@booking.com', '2027-01-20', '2027-01-22'],
      ['same-day', '2027-02-10', '2027-02-11'],
      ['dur', '2027-03-01', '2027-03-04'],
      ['single', '2027-04-01', '2027-04-02'],
    ])
  })

  it('skips cancelled and past events, cuts the horizon, and invents ids when missing', () => {
    const text = cal(
      ev('UID:gone', 'STATUS:CANCELLED', 'DTSTART;VALUE=DATE:20270110', 'DTEND;VALUE=DATE:20270112'),
      ev('UID:past', 'DTSTART;VALUE=DATE:20261201', 'DTEND;VALUE=DATE:20261205'),
      ev('UID:spans-today', 'DTSTART;VALUE=DATE:20261230', 'DTEND;VALUE=DATE:20270108'),
      ev('UID:far', 'DTSTART;VALUE=DATE:20300101', 'DTEND;VALUE=DATE:20300105'),
      ev('DTSTART;VALUE=DATE:20270115', 'DTEND;VALUE=DATE:20270116'),
    )
    expect(parseICal(text, TODAY).map((b) => [b.uid, b.starts_on, b.ends_on])).toEqual([
      ['spans-today', '2027-01-04', '2027-01-08'],
      ['event-5-2027-01-15', '2027-01-15', '2027-01-16'],
    ])
  })

  it('refuses anything that is not a calendar, so a wrong link is never read as "no bookings"', () => {
    expect(() => parseICal('<!doctype html><title>Log in</title>', TODAY)).toThrow(ICalError)
    expect(parseICal(cal(), TODAY)).toEqual([])
  })
})

describe('fullRanges and buildICal', () => {
  const stays = [
    { id: 'a', check_in: '2027-01-10', check_out: '2027-01-15' },
    { id: 'b', check_in: '2027-01-12', check_out: '2027-01-20' },
    { id: 'c', check_in: '2027-01-14', check_out: '2027-01-16' },
  ]

  it('exports every booking for a room sold whole', () => {
    expect(fullRanges(stays, 1, 'r').map((s) => s.id)).toEqual(['a', 'b', 'c'])
  })

  it('exports only the nights a shared room is full', () => {
    expect(fullRanges(stays, 2, 'r').map((s) => [s.check_in, s.check_out])).toEqual([['2027-01-12', '2027-01-16']])
    expect(fullRanges(stays, 3, 'r').map((s) => [s.check_in, s.check_out])).toEqual([['2027-01-14', '2027-01-15']])
    expect(fullRanges(stays, 4, 'r')).toEqual([])
  })

  it('writes a valid feed with no guest details that reads back the same', () => {
    const text = buildICal({ calendarName: 'Acacia Hotel — Room 12, Osu', ranges: fullRanges(stays, 1, 'r'), now: new Date('2027-01-05T10:00:00Z') })
    expect(text.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(text).toContain('X-WR-CALNAME:Acacia Hotel — Room 12\\, Osu')
    expect(text).toContain('SUMMARY:Booked on Beddilo')
    for (const line of text.split('\r\n')) expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75)
    expect(parseICal(text, TODAY).map((b) => [b.uid, b.starts_on, b.ends_on])).toEqual([
      ['a@beddilo.com', '2027-01-10', '2027-01-15'],
      ['b@beddilo.com', '2027-01-12', '2027-01-20'],
      ['c@beddilo.com', '2027-01-14', '2027-01-16'],
    ])
  })
})

describe('calendar links', () => {
  it('accepts https and webcal links to ordinary sites', () => {
    expect(checkCalendarUrl('https://www.airbnb.com/calendar/ical/123.ics?s=abc')).toBeNull()
    expect(checkCalendarUrl('webcal://admin.booking.com/hotel/ical.ics?t=x')).toBeNull()
    expect(normaliseCalendarUrl('webcal://admin.booking.com/ical.ics?t=x')).toBe('https://admin.booking.com/ical.ics?t=x')
  })

  it('refuses insecure, internal and odd links', () => {
    for (const bad of [
      'http://www.airbnb.com/calendar.ics',
      'https://localhost/cal.ics',
      'https://127.0.0.1/cal.ics',
      'https://[::1]/cal.ics',
      'https://169.254.169.254/latest/meta-data',
      'https://intranet/cal.ics',
      'https://printer.local/cal.ics',
      'https://user:pass@example.com/cal.ics',
      'https://example.com:8443/cal.ics',
      'file:///etc/passwd',
      'not a link',
    ]) {
      expect(checkCalendarUrl(bad), bad).not.toBeNull()
    }
  })

  it('knows which addresses are private', () => {
    for (const ip of ['10.0.0.5', '172.16.3.4', '192.168.1.1', '127.0.0.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1']) {
      expect(isPrivateAddress(ip), ip).toBe(true)
    }
    for (const ip of ['54.230.1.10', '8.8.8.8', '2a03:2880:f12f:83:face:b00c::25de']) {
      expect(isPrivateAddress(ip), ip).toBe(false)
    }
  })
})
