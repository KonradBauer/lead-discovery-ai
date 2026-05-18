import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Lead } from '@/lib/types/lead'

const mockCreate = vi.hoisted(() => vi.fn())

vi.mock('@anthropic-ai/sdk', () => ({
  default: vi.fn(() => ({ messages: { create: mockCreate } })),
}))

vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }))

const mockLead: Lead = {
  id: 'lead-1',
  searchId: null,
  placeId: 'place-1',
  name: 'Hydraulik Kowalski',
  address: 'ul. Rzemieślnicza 5, Kraków',
  phone: '+48 123 456 789',
  website: 'https://hydraulik-kowalski.pl',
  email: null,
  category: 'plumber',
  city: 'Kraków',
  performanceScore: 42,
  performanceScoreMobile: null,
  performanceGrade: 'F',
  mobileFriendly: false,
  pagespeedCheckedAt: null,
  emailGenerated: null,
  status: 'new',
  notes: null,
  createdAt: '2026-05-18T00:00:00Z',
}

const validResponse = {
  content: [{ type: 'text', text: '{"subject":"Propozycja strony WWW","body":"Dzień dobry, chciałem..."}' }],
}

beforeEach(() => {
  process.env.ANTHROPIC_API_KEY = 'test-key'
  mockCreate.mockClear()
  mockCreate.mockResolvedValue(validResponse)
})

describe('generateColdEmail', () => {
  it('returns { subject, body } from Claude response', async () => {
    const { generateColdEmail } = await import('@/lib/claude')
    const result = await generateColdEmail(mockLead)

    expect(result.subject).toBe('Propozycja strony WWW')
    expect(result.body).toBe('Dzień dobry, chciałem...')
  })

  it('prompt contains "firma nie ma strony internetowej" when website is null', async () => {
    const { generateColdEmail } = await import('@/lib/claude')
    const leadNoWebsite = { ...mockLead, website: null, performanceScore: null }
    await generateColdEmail(leadNoWebsite)

    const passedContent = (mockCreate.mock.calls[0][0] as { messages: Array<{ content: string }> })
      .messages[0].content
    expect(passedContent.toLowerCase()).toContain('firma nie ma strony internetowej')
  })

  it('prompt contains performance_score when website exists', async () => {
    const { generateColdEmail } = await import('@/lib/claude')
    const leadWithScore = { ...mockLead, performanceScore: 28 }
    await generateColdEmail(leadWithScore)

    const passedContent = (mockCreate.mock.calls[0][0] as { messages: Array<{ content: string }> })
      .messages[0].content
    expect(passedContent).toContain('28/100')
  })

  it('throws AppError when Claude returns partial JSON (missing body)', async () => {
    const { generateColdEmail } = await import('@/lib/claude')
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: '{"subject":"Only subject"}' }],
    })

    await expect(generateColdEmail(mockLead)).rejects.toMatchObject({ code: 'CLAUDE_API_ERROR' })
  })

  it('throws AppError when Claude returns non-JSON', async () => {
    const { generateColdEmail } = await import('@/lib/claude')
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'Przepraszam, nie mogę...' }],
    })

    await expect(generateColdEmail(mockLead)).rejects.toMatchObject({ code: 'CLAUDE_API_ERROR' })
  })
})
