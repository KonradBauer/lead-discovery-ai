import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'

export interface PlaceBasic {
  placeId: string
  name: string
  address: string | null
}

export interface PlaceDetails {
  placeId: string
  name: string
  address: string | null
  phone: string | null
  website: string | null
  category: string | null
  city: string | null
}

interface AddressComponent {
  long_name: string
  short_name: string
  types: string[]
}

interface TextSearchItem {
  place_id: string
  name: string
  formatted_address: string | null
}

interface TextSearchResponse {
  status: string
  results: TextSearchItem[]
  next_page_token?: string
  error_message?: string
}

interface PlaceDetailsResult {
  place_id: string
  name: string
  formatted_address: string | null
  formatted_phone_number: string | null
  website: string | null
  types: string[] | null
  address_components: AddressComponent[] | null
}

interface PlaceDetailsResponse {
  status: string
  result: PlaceDetailsResult
  error_message?: string
}

const BASE_URL = 'https://maps.googleapis.com/maps/api/place'
const MAX_PAGES = 3
const PAGE_DELAY_MS = 2000
const DETAILS_FIELDS = 'place_id,name,formatted_address,formatted_phone_number,website,types,address_components'

// Types to skip when extracting primary category from Google Places types
const GENERIC_TYPES = new Set([
  'point_of_interest',
  'establishment',
  'store',
  'food',
  'premise',
  'street_address',
])

function getApiKey(): string {
  const key = process.env.GOOGLE_MAPS_API_KEY
  if (!key) throw new AppError('Missing GOOGLE_MAPS_API_KEY', 'CONFIG_ERROR')
  return key
}

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

function extractCity(components: AddressComponent[]): string | null {
  for (const type of ['locality', 'administrative_area_level_2']) {
    const c = components.find(comp => comp.types.includes(type))
    if (c) return c.long_name
  }
  return null
}

function extractCategory(types: string[]): string | null {
  return types.find(t => !GENERIC_TYPES.has(t)) ?? null
}

export async function searchPlaces(query: string, location: string): Promise<PlaceBasic[]> {
  const key = getApiKey()
  const results: PlaceBasic[] = []
  let pageToken: string | undefined

  for (let page = 0; page < MAX_PAGES; page++) {
    const url = new URL(`${BASE_URL}/textsearch/json`)
    url.searchParams.set('query', `${query} ${location}`)
    url.searchParams.set('language', 'pl')
    url.searchParams.set('key', key)
    if (pageToken) url.searchParams.set('pagetoken', pageToken)

    const res = await fetch(url.toString())
    if (!res.ok) throw new AppError(`Google Maps HTTP ${res.status}`, 'GOOGLE_API_ERROR')

    const data = (await res.json()) as TextSearchResponse

    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      throw new AppError(
        `Google Maps: ${data.status}${data.error_message ? ` — ${data.error_message}` : ''}`,
        'GOOGLE_API_ERROR'
      )
    }

    for (const r of data.results) {
      results.push({ placeId: r.place_id, name: r.name, address: r.formatted_address ?? null })
    }

    logger.info({ page: page + 1, found: data.results.length, query }, 'Google Maps page fetched')

    if (!data.next_page_token || data.status === 'ZERO_RESULTS') break
    pageToken = data.next_page_token
    await sleep(PAGE_DELAY_MS)
  }

  return results
}

export async function getPlaceDetails(placeId: string): Promise<PlaceDetails> {
  const key = getApiKey()
  const url = new URL(`${BASE_URL}/details/json`)
  url.searchParams.set('place_id', placeId)
  url.searchParams.set('fields', DETAILS_FIELDS)
  url.searchParams.set('language', 'pl')
  url.searchParams.set('key', key)

  const res = await fetch(url.toString())
  if (!res.ok) throw new AppError(`Places Details HTTP ${res.status}`, 'GOOGLE_API_ERROR')

  const data = (await res.json()) as PlaceDetailsResponse

  if (data.status !== 'OK') {
    throw new AppError(
      `Places Details: ${data.status}${data.error_message ? ` — ${data.error_message}` : ''}`,
      'GOOGLE_API_ERROR'
    )
  }

  const r = data.result
  return {
    placeId: r.place_id,
    name: r.name,
    address: r.formatted_address ?? null,
    phone: r.formatted_phone_number ?? null,
    website: r.website ?? null,
    category: r.types ? extractCategory(r.types) : null,
    city: r.address_components ? extractCity(r.address_components) : null,
  }
}
