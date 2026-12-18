/**
 * The owner takings data (/api/reports/daily/...) answers owners and
 * managers only; other staff get 403, as the page itself sends them away.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

let role: string | null = 'owner'

vi.mock('next/headers', () => ({
  headers: async () => new Map([['x-tenant-id', 't1'], ['x-tenant-role', role]].filter(([, v]) => v !== null) as [string, string][]),
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) } }),
}))
vi.mock('@/lib/reports/daily', () => ({
  getDailyReport: async () => ({ date: '2026-12-17', revenue: 100 }),
  recomputeDailyReport: async () => ({ date: '2026-12-17', revenue: 100 }),
  listDailyReports: async () => [],
}))

import { GET as getDay, POST as recomputeDay } from '@/app/api/reports/daily/[date]/route'
import { GET as exportCsv } from '@/app/api/reports/daily/export/route'

const params = { params: Promise.resolve({ date: '2026-12-17' }) }
const req = (url: string) => new NextRequest(new URL(url, 'http://localhost'))

beforeEach(() => { role = 'owner' })

describe('daily takings routes', () => {
  it.each(['receptionist', 'housekeeper', 'accountant'])('refuse %s', async (r) => {
    role = r
    expect((await getDay(req('/api/reports/daily/2026-12-17'), params)).status).toBe(403)
    expect((await recomputeDay(req('/api/reports/daily/2026-12-17'), params)).status).toBe(403)
    expect((await exportCsv(req('/api/reports/daily/export?from=2026-12-01&to=2026-12-17'))).status).toBe(403)
  })

  it('refuse a missing role', async () => {
    role = null
    expect((await getDay(req('/api/reports/daily/2026-12-17'), params)).status).toBe(403)
  })

  it.each(['owner', 'manager'])('answer %s', async (r) => {
    role = r
    expect((await getDay(req('/api/reports/daily/2026-12-17'), params)).status).toBe(200)
    expect((await recomputeDay(req('/api/reports/daily/2026-12-17'), params)).status).toBe(200)
    expect((await exportCsv(req('/api/reports/daily/export?from=2026-12-01&to=2026-12-17'))).status).not.toBe(403)
  })
})
