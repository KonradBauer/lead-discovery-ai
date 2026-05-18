import { describe, it, expect, vi } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }))

function buildLeadsMock(rows: unknown[], filterCheck?: (key: string, val: string) => void) {
  const chain: Record<string, unknown> = {}

  const makeFilter = (key: string) => vi.fn((val: string) => {
    if (filterCheck) filterCheck(key, val)
    return chain
  })

  chain.select = vi.fn().mockReturnValue(chain)
  chain.order = vi.fn().mockReturnValue(chain)
  chain.limit = vi.fn().mockReturnValue(chain)
  chain.eq = makeFilter('eq')
  chain.ilike = makeFilter('ilike')
  chain.then = (onfulfilled: (v: unknown) => unknown) =>
    Promise.resolve({ data: rows, error: null }).then(onfulfilled)

  return { from: vi.fn().mockReturnValue(chain) }
}

const LEAD_ROW = {
  id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  search_id: null,
  place_id: 'place-1',
  name: 'Elektryk Kowalski',
  address: 'ul. Polna 1',
  phone: '+48 500 000 001',
  website: 'https://elektryk.pl',
  email: 'kontakt@elektryk.pl',
  category: 'electrician',
  city: 'Warszawa',
  performance_score: 30,
  performance_score_mobile: null,
  performance_grade: 'F',
  mobile_friendly: false,
  pagespeed_checked_at: null,
  email_generated: null,
  status: 'new',
  notes: null,
  created_at: '2026-05-18T00:00:00Z',
}

describe('GET /api/leads/export', () => {
  it('returns xlsx Content-Type with data', async () => {
    vi.resetModules()
    vi.doMock('@/lib/supabase', () => ({ getSupabase: () => buildLeadsMock([LEAD_ROW]) }))
    const { GET } = await import('@/app/api/leads/export/route')

    const req = new NextRequest('http://localhost/api/leads/export')
    const res = await GET(req)

    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toContain('spreadsheetml')
    expect(res.headers.get('Content-Disposition')).toContain('.xlsx')
  })

  it('applies grade filter to Supabase query', async () => {
    vi.resetModules()
    const eqValues: string[] = []
    const chain: Record<string, unknown> = {}
    chain.select = vi.fn().mockReturnValue(chain)
    chain.order = vi.fn().mockReturnValue(chain)
    chain.limit = vi.fn().mockReturnValue(chain)
    chain.eq = vi.fn((_col: string, val: string) => { eqValues.push(val); return chain })
    chain.ilike = vi.fn().mockReturnValue(chain)
    chain.then = (onfulfilled: (v: unknown) => unknown) =>
      Promise.resolve({ data: [LEAD_ROW], error: null }).then(onfulfilled)

    vi.doMock('@/lib/supabase', () => ({ getSupabase: () => ({ from: vi.fn().mockReturnValue(chain) }) }))
    const { GET } = await import('@/app/api/leads/export/route')

    const req = new NextRequest('http://localhost/api/leads/export?grade=F')
    const res = await GET(req)

    expect(res.status).toBe(200)
    expect(eqValues).toContain('F')
  })

  it('returns 500 on database error', async () => {
    vi.resetModules()
    const chain: Record<string, unknown> = {}
    chain.select = vi.fn().mockReturnValue(chain)
    chain.order = vi.fn().mockReturnValue(chain)
    chain.limit = vi.fn().mockReturnValue(chain)
    chain.eq = vi.fn().mockReturnValue(chain)
    chain.ilike = vi.fn().mockReturnValue(chain)
    chain.then = (onfulfilled: (v: unknown) => unknown) =>
      Promise.resolve({ data: null, error: { message: 'DB down' } }).then(onfulfilled)

    vi.doMock('@/lib/supabase', () => ({ getSupabase: () => ({ from: vi.fn().mockReturnValue(chain) }) }))
    const { GET } = await import('@/app/api/leads/export/route')

    const req = new NextRequest('http://localhost/api/leads/export')
    const res = await GET(req)

    expect(res.status).toBe(500)
    const body = await res.json() as { error: { code: string } }
    expect(body.error.code).toBe('DATABASE_ERROR')
  })
})
