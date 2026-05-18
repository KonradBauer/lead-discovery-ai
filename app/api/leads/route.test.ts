import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET } from '@/app/api/leads/route'

vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }))

const mockLeadRow = {
  id: 'lead-1',
  search_id: null,
  place_id: 'place-1',
  name: 'Test Firma',
  address: 'ul. Testowa 1',
  phone: null,
  website: 'https://test.pl',
  email: null,
  category: 'plumber',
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

function buildSupabaseMock(resolveValue: unknown) {
  const chain: Record<string, unknown> = {}
  for (const m of ['select', 'order', 'range', 'eq', 'ilike']) {
    chain[m] = vi.fn().mockReturnValue(chain)
  }
  chain.then = (onfulfilled: (v: unknown) => unknown, onrejected?: (e: unknown) => unknown) =>
    Promise.resolve(resolveValue).then(onfulfilled, onrejected)
  return { from: vi.fn().mockReturnValue(chain) }
}

beforeEach(() => {
  vi.resetModules()
})

describe('GET /api/leads', () => {
  it('returns leads with correct structure', async () => {
    vi.doMock('@/lib/supabase', () => ({
      getSupabase: () => buildSupabaseMock({ data: [mockLeadRow], error: null, count: 1 }),
    }))
    const { GET: freshGET } = await import('@/app/api/leads/route')

    const req = new NextRequest('http://localhost/api/leads')
    const res = await freshGET(req)
    expect(res.status).toBe(200)

    const body = await res.json() as { data: { leads: unknown[]; total: number } }
    expect(body.data.leads).toHaveLength(1)
    expect(body.data.total).toBe(1)
  })

  it('returns leads filtered by grade=F', async () => {
    vi.doMock('@/lib/supabase', () => ({
      getSupabase: () => buildSupabaseMock({ data: [mockLeadRow], error: null, count: 1 }),
    }))
    const { GET: freshGET } = await import('@/app/api/leads/route')

    const req = new NextRequest('http://localhost/api/leads?grade=F')
    const res = await freshGET(req)
    expect(res.status).toBe(200)

    const body = await res.json() as { data: { leads: Array<{ performanceGrade: string }> } }
    expect(body.data.leads[0].performanceGrade).toBe('F')
  })
})
