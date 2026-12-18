/**
 * The shared CSV export: guest exports for email leave out ID numbers;
 * the download keeps them.
 */
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/data/booking-finance', () => ({ calculateInvoiceFinancials: () => ({}) }))

import { buildExport, toCsv } from '@/lib/reports/export-csv'

const occupant = {
  first_name: 'Ama', last_name: 'Mensah', other_names: null, gender: 'female', date_of_birth: null,
  type: 'student', status: 'active', phone: '0244000000', alternate_phone: null, email: null,
  home_address: null, region_of_origin: null, institution: 'KNUST', student_id: 'S1', programme: null,
  year_of_study: null, semester: null, national_id_type: 'ghana_card', national_id_number: 'GHA-123',
  notes: null, created_at: '2026-12-01T00:00:00Z',
}

function client() {
  const q: any = {}
  for (const m of ['select', 'eq', 'order']) q[m] = () => q
  q.then = (res: any) => Promise.resolve({ data: [occupant], error: null }).then(res)
  return { from: () => q } as any
}

describe('buildExport', () => {
  it('keeps ID numbers in the download', async () => {
    const { csv } = await buildExport(client(), 't1', 'occupants')
    expect(csv).toContain('national_id_number')
    expect(csv).toContain('GHA-123')
  })
  it('leaves ID numbers out of emailed exports', async () => {
    const { csv } = await buildExport(client(), 't1', 'occupants', { forEmail: true })
    expect(csv).not.toContain('national_id')
    expect(csv).not.toContain('GHA-123')
    expect(csv).toContain('Ama Mensah')
  })
})

describe('toCsv', () => {
  it('quotes commas, quotes and new lines', () => {
    expect(toCsv([{ a: 'x,y', b: 'say "hi"', c: 'l1\nl2' }])).toBe('a,b,c\n"x,y","say ""hi""","l1\nl2"')
  })
})
