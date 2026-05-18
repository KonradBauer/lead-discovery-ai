import { describe, it, expect, vi } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }))
vi.mock('@/lib/mailer', () => ({ send: vi.fn().mockResolvedValue(undefined) }))

function buildLeadSingleMock(leadData: unknown) {
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: leadData, error: null }),
        }),
      }),
      insert: vi.fn().mockResolvedValue({ error: null }),
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      }),
    }),
  }
}

const params = Promise.resolve({ id: 'lead-1' })

describe('POST /api/leads/[id]/send-email', () => {
  it('returns 400 when lead has no email', async () => {
    vi.resetModules()
    vi.doMock('@/lib/supabase', () => ({
      getSupabase: () => buildLeadSingleMock({
        id: 'lead-1', email: null, status: 'new', email_generated: null, name: 'Firma'
      }),
    }))
    const { POST } = await import('@/app/api/leads/[id]/send-email/route')

    const req = new NextRequest('http://localhost/api/leads/lead-1/send-email', { method: 'POST' })
    const res = await POST(req, { params })

    expect(res.status).toBe(400)
    const body = await res.json() as { error: { code: string; message: string } }
    expect(body.error.code).toBe('VALIDATION_ERROR')
    expect(body.error.message).toContain('email')
  })

  it('returns 200 when lead has email', async () => {
    vi.resetModules()
    vi.doMock('@/lib/supabase', () => ({
      getSupabase: () => buildLeadSingleMock({
        id: 'lead-1',
        email: 'kontakt@firma.pl',
        status: 'new',
        email_generated: '{"subject":"Test","body":"Treść"}',
        name: 'Firma ABC',
      }),
    }))
    const { POST } = await import('@/app/api/leads/[id]/send-email/route')

    const req = new NextRequest('http://localhost/api/leads/lead-1/send-email', { method: 'POST' })
    const res = await POST(req, { params })

    expect(res.status).toBe(200)
  })
})
