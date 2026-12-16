import { randomBytes } from 'node:crypto'
import { SITE_URL } from '@/lib/brand'

/** Most other-site calendars one room can import. */
export const MAX_FEEDS_PER_ROOM = 5

/** A new secret for a room's export link (32 URL-safe characters). */
export function newExportToken(): string {
  return randomBytes(24).toString('base64url')
}

/** The link other sites import to see a room's Beddilo bookings. */
export function exportUrl(token: string): string {
  return `${SITE_URL}/api/ical/room/${token}.ics`
}

/** Columns of room_calendar_feeds the dashboard shows. */
export const FEED_COLUMNS = 'id, room_id, name, url, last_synced_at, last_status, last_error, event_count, created_at'
