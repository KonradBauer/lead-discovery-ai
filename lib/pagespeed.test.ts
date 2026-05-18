import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { checkUrl } from '@/lib/pagespeed'

function mockResponse(data: unknown) {
  return { ok: true, json: vi.fn().mockResolvedValue(data) }
}

function makeAbortError(): Error {
  const err = new Error('The user aborted a request.')
  err.name = 'AbortError'
  return err
}

beforeEach(() => {
  process.env.GOOGLE_PAGESPEED_API_KEY = 'test-key'
})

afterEach(() => {
  vi.unstubAllGlobals()
  delete process.env.GOOGLE_PAGESPEED_API_KEY
})

describe('checkUrl', () => {
  it('returns score 45 and mobileFriendly false for slow site', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse({
      lighthouseResult: { categories: { performance: { score: 0.45 } } },
      loadingExperience: { overall_category: 'SLOW' },
    })))

    const result = await checkUrl('https://slow-site.pl')

    expect(result.score).toBe(45)
    expect(result.mobileFriendly).toBe(false)
  })

  it('returns null values when fetch throws AbortError (timeout)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(makeAbortError()))

    const result = await checkUrl('https://timeouting-site.pl')

    expect(result.score).toBeNull()
    expect(result.mobileFriendly).toBeNull()
  })

  it('rounds score correctly', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse({
      lighthouseResult: { categories: { performance: { score: 0.724 } } },
      loadingExperience: { overall_category: 'FAST' },
    })))

    const result = await checkUrl('https://fast-site.pl')

    expect(result.score).toBe(72)
    expect(result.mobileFriendly).toBe(true)
  })

  it('returns null score when performance score missing from response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse({
      lighthouseResult: { categories: {} },
      loadingExperience: {},
    })))

    const result = await checkUrl('https://weird-response.pl')

    expect(result.score).toBeNull()
  })

  it('uses mobile strategy by default', async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockResponse({
      lighthouseResult: { categories: { performance: { score: 0.9 } } },
      loadingExperience: { overall_category: 'FAST' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    await checkUrl('https://example.pl')

    const calledUrl = (fetchMock.mock.calls[0][0] as string)
    expect(calledUrl).toContain('strategy=mobile')
  })
})
