import { NextRequest, NextResponse } from 'next/server'
import pLimit from 'p-limit'
import { searchRequestSchema } from '@/lib/validators/lead'
import { searchPlaces, getPlaceDetails, type PlaceDetails } from '@/lib/google-maps'
import { getSupabase } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { AppError, isAppError } from '@/lib/errors'

const DETAILS_CONCURRENCY = 10

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json(
      { data: null, error: { code: 'VALIDATION_ERROR', message: 'Nieprawidłowe JSON body' } },
      { status: 400 }
    )
  }

  const parsed = searchRequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0].message } },
      { status: 400 }
    )
  }

  const { query, location } = parsed.data

  try {
    const supabase = getSupabase()

    const { data: search, error: searchError } = await supabase
      .from('searches')
      .insert({ query, location })
      .select('id')
      .single()

    if (searchError) throw new AppError(searchError.message, 'DATABASE_ERROR')

    const places = await searchPlaces(query, location)
    logger.info({ query, location, found: places.length }, 'Places search complete')

    const limit = pLimit(DETAILS_CONCURRENCY)
    const results = await Promise.allSettled(
      places.map(p => limit(() => getPlaceDetails(p.placeId)))
    )

    const details = results
      .filter((r): r is PromiseFulfilledResult<PlaceDetails> => r.status === 'fulfilled')
      .map(r => r.value)

    const failed = results.filter(r => r.status === 'rejected').length
    if (failed > 0) logger.warn({ failed, total: places.length }, 'Some place details failed')

    if (details.length > 0) {
      const upsertPayload = details.map(d => ({
        search_id: search.id,
        place_id: d.placeId,
        name: d.name,
        address: d.address,
        phone: d.phone,
        website: d.website,
        category: d.category,
        city: d.city,
      }))

      const { error: upsertError } = await supabase
        .from('leads')
        .upsert(upsertPayload, { onConflict: 'place_id', ignoreDuplicates: false })

      if (upsertError) throw new AppError(upsertError.message, 'DATABASE_ERROR')
    }

    await supabase
      .from('searches')
      .update({ results_count: details.length })
      .eq('id', search.id)

    logger.info({ searchId: search.id, count: details.length }, 'Search saved')
    return NextResponse.json({ data: { searchId: search.id, count: details.length }, error: null })
  } catch (err) {
    if (isAppError(err)) {
      return NextResponse.json(
        { data: null, error: { code: err.code, message: err.message } },
        { status: err.code === 'VALIDATION_ERROR' ? 400 : 500 }
      )
    }
    logger.error({ err }, 'Unexpected error in POST /api/search')
    return NextResponse.json(
      { data: null, error: { code: 'INTERNAL_ERROR', message: 'Wewnętrzny błąd serwera' } },
      { status: 500 }
    )
  }
}
