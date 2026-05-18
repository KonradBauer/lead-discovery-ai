import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { searchPlaces, getPlaceDetails } from '@/lib/google-maps'

function mockResponse(data: unknown) {
  return { ok: true, json: vi.fn().mockResolvedValue(data) }
}

const singlePageResponse = {
  status: 'OK',
  results: [
    { place_id: 'place1', name: 'Firma Elektryczna ABC', formatted_address: 'ul. Polna 1, Warszawa' },
  ],
}

const page1WithToken = {
  status: 'OK',
  results: [{ place_id: 'p1', name: 'Firma 1', formatted_address: 'Warszawa' }],
  next_page_token: 'token_abc',
}

const page2NoToken = {
  status: 'OK',
  results: [{ place_id: 'p2', name: 'Firma 2', formatted_address: 'Warszawa' }],
}

const detailsWithWebsite = {
  status: 'OK',
  result: {
    place_id: 'place1',
    name: 'Firma Elektryczna ABC',
    formatted_address: 'ul. Polna 1, Warszawa',
    formatted_phone_number: '+48 123 456 789',
    website: 'https://firma-abc.pl',
    types: ['electrician', 'point_of_interest', 'establishment'],
    address_components: [
      { long_name: 'Warszawa', short_name: 'Warszawa', types: ['locality', 'political'] },
    ],
  },
}

const detailsWithoutWebsite = {
  status: 'OK',
  result: {
    place_id: 'place2',
    name: 'Hydraulik XYZ',
    formatted_address: 'ul. Różana 5, Kraków',
    formatted_phone_number: null,
    website: null,
    types: ['plumber', 'establishment'],
    address_components: [
      { long_name: 'Kraków', short_name: 'Kraków', types: ['locality'] },
    ],
  },
}

beforeEach(() => {
  process.env.GOOGLE_MAPS_API_KEY = 'test-key'
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  delete process.env.GOOGLE_MAPS_API_KEY
})

describe('searchPlaces', () => {
  it('returns PlaceBasic array from single-page API response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse(singlePageResponse)))

    const results = await searchPlaces('elektryk', 'Warszawa')

    expect(results).toHaveLength(1)
    expect(results[0]).toEqual({
      placeId: 'place1',
      name: 'Firma Elektryczna ABC',
      address: 'ul. Polna 1, Warszawa',
    })
  })

  it('fetches second page when next_page_token present', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(mockResponse(page1WithToken))
      .mockResolvedValueOnce(mockResponse(page2NoToken))
    vi.stubGlobal('fetch', fetchMock)

    const promise = searchPlaces('elektryk', 'Warszawa')
    await vi.runAllTimersAsync()
    const results = await promise

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(results).toHaveLength(2)
    expect(results[0].placeId).toBe('p1')
    expect(results[1].placeId).toBe('p2')
  })

  it('stops paging on ZERO_RESULTS', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse({
      status: 'ZERO_RESULTS',
      results: [],
    })))

    const results = await searchPlaces('nonsense99999', 'Warszawa')

    expect(results).toHaveLength(0)
  })

  it('throws AppError on non-OK API status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse({
      status: 'REQUEST_DENIED',
      results: [],
      error_message: 'API key missing',
    })))

    await expect(searchPlaces('elektryk', 'Warszawa')).rejects.toThrow('REQUEST_DENIED')
  })
})

describe('getPlaceDetails', () => {
  it('maps full response to PlaceDetails with website', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse(detailsWithWebsite)))

    const details = await getPlaceDetails('place1')

    expect(details.placeId).toBe('place1')
    expect(details.name).toBe('Firma Elektryczna ABC')
    expect(details.website).toBe('https://firma-abc.pl')
    expect(details.phone).toBe('+48 123 456 789')
    expect(details.city).toBe('Warszawa')
    expect(details.category).toBe('electrician')
  })

  it('maps response without website to PlaceDetails with null website', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse(detailsWithoutWebsite)))

    const details = await getPlaceDetails('place2')

    expect(details.website).toBeNull()
    expect(details.phone).toBeNull()
    expect(details.city).toBe('Kraków')
    expect(details.category).toBe('plumber')
  })

  it('throws AppError on non-OK details status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse({
      status: 'NOT_FOUND',
      result: {},
    })))

    await expect(getPlaceDetails('invalid-id')).rejects.toThrow('NOT_FOUND')
  })
})
