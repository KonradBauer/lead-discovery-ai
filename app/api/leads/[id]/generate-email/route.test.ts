import { describe, it, expect, vi } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }))

function buildLeadSingleMock(leadData: unknown) {
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: leadData, error: null }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      }),
    }),
  }
}

const LEAD_ROW = {
  id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  search_id: null,
  place_id: 'place-1',
  name: 'Elektryk Kowalski',
  address: null,
  phone: null,
  website: 'https://elektryk.pl',
  email: null,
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

const params = Promise.resolve({ id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' })

describe('POST /api/leads/[id]/generate-email', () => {
  it('returns 404 for non-UUID id', async () => {
    vi.resetModules()
    vi.doMock('@/lib/supabase', () => ({ getSupabase: vi.fn() }))
    vi.doMock('@/lib/claude', () => ({ generateColdEmail: vi.fn() }))
    const { POST } = await import('@/app/api/leads/[id]/generate-email/route')

    const badParams = Promise.resolve({ id: 'not-a-uuid' })
    const req = new NextRequest('http://localhost/api/leads/not-a-uuid/generate-email', { method: 'POST' })
    const res = await POST(req, { params: badParams })

    expect(res.status).toBe(404)
  })

  it('returns 404 when lead not found', async () => {
    vi.resetModules()
    vi.doMock('@/lib/supabase', () => ({
      getSupabase: () => ({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: null, error: { message: 'Not found' } }),
            }),
          }),
        }),
      }),
    }))
    vi.doMock('@/lib/claude', () => ({ generateColdEmail: vi.fn(), rowToLead: vi.fn() }))
    const { POST } = await import('@/app/api/leads/[id]/generate-email/route')

    const req = new NextRequest('http://localhost/api/leads/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/generate-email', { method: 'POST' })
    const res = await POST(req, { params })

    expect(res.status).toBe(404)
    const body = await res.json() as { error: { code: string } }
    expect(body.error.code).toBe('NOT_FOUND')
  })

  it('returns 200 with generated email on success', async () => {
    vi.resetModules()
    vi.doMock('@/lib/supabase', () => ({ getSupabase: () => buildLeadSingleMock(LEAD_ROW) }))
    vi.doMock('@/lib/claude', () => ({
      generateColdEmail: vi.fn().mockResolvedValue({ subject: 'Temat', body: 'Treść' }),
    }))
    const { POST } = await import('@/app/api/leads/[id]/generate-email/route')

    const req = new NextRequest('http://localhost/api/leads/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/generate-email', { method: 'POST' })
    const res = await POST(req, { params })

    expect(res.status).toBe(200)
    const body = await res.json() as { data: { subject: string; body: string } }
    expect(body.data.subject).toBe('Temat')
    expect(body.data.body).toBe('Treść')
  })
})
