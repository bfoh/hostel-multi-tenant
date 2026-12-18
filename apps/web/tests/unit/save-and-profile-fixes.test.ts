import { afterEach, describe, expect, it, vi } from 'vitest'

const toast = vi.fn()
vi.mock('@/components/ui/toaster', () => ({ toast: (m: unknown) => toast(m) }))

let selected = ''
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => {
    const c: any = {
      select: (cols: string) => { selected = cols; return c },
      eq: () => c,
      maybeSingle: async () => ({ data: { id: 'o1' }, error: null }),
    }
    return { from: () => c }
  },
}))
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-tenant-id': 't1' }) }))

import { saveJson } from '@/lib/client/save-json'

afterEach(() => { vi.unstubAllGlobals(); toast.mockClear() })

describe('saveJson', () => {
  it('returns true and stays quiet when the save works', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })))
    expect(await saveJson('/api/x', { status: 'done' })).toBe(true)
    expect(toast).not.toHaveBeenCalled()
  })

  it("returns false and shows the server's reason when the save is refused", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'Not allowed' }), { status: 403 })))
    expect(await saveJson('/api/x', { status: 'done' }, { what: 'the task' })).toBe(false)
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ type: 'error', title: "Couldn't save the task", description: 'Not allowed' }))
  })

  it('returns false with no connection', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
    expect(await saveJson('/api/x', {}, { method: 'POST' })).toBe(false)
    expect(toast).toHaveBeenCalledTimes(1)
  })
})

describe('guest profile', () => {
  it('loads the verified flag and whether the guest has an account', async () => {
    const { getOccupantById } = await import('@/lib/data/occupants')
    await getOccupantById('o1')
    for (const col of ['user_id', 'id_verified', 'id_rejection_notes']) expect(selected).toContain(col)
  })
})
