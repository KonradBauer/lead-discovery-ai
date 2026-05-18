import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { PATCH } from '@/app/api/leads/[id]/route'

// Supabase not called for validation errors — mock prevents accidental DB access
vi.mock('@/lib/supabase', () => ({ getSupabase: vi.fn() }))
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }))

function makeRequest(body: unknown, id = 'test-id') {
  return new NextRequest(`http://localhost/api/leads/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  })
}

const params = Promise.resolve({ id: 'test-id' })

describe('PATCH /api/leads/[id]', () => {
  it('returns 400 for invalid status', async () => {
    const res = await PATCH(makeRequest({ status: 'invalid' }), { params })
    expect(res.status).toBe(400)
    const body = await res.json() as { error: { code: string } }
    expect(body.error.code).toBe('VALIDATION_ERROR')
  })

  it('returns 400 for invalid email format', async () => {
    const res = await PATCH(makeRequest({ email: 'not-an-email' }), { params })
    expect(res.status).toBe(400)
    const body = await res.json() as { error: { code: string } }
    expect(body.error.code).toBe('VALIDATION_ERROR')
  })

  it('returns 400 for malformed JSON body', async () => {
    const req = new NextRequest('http://localhost/api/leads/test-id', {
      method: 'PATCH',
      body: 'not json',
      headers: { 'Content-Type': 'application/json' },
    })
    const res = await PATCH(req, { params })
    expect(res.status).toBe(400)
  })

  it('returns 200 for empty body (no-op update)', async () => {
    const res = await PATCH(makeRequest({}), { params })
    expect(res.status).toBe(200)
  })
})
