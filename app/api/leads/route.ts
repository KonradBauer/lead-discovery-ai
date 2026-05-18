import { NextRequest, NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { rowToLead } from '@/lib/types/lead'
import { logger } from '@/lib/logger'
import { AppError, isAppError } from '@/lib/errors'

const PAGE_SIZE = 50

export async function GET(req: NextRequest): Promise<NextResponse> {
  const sp = req.nextUrl.searchParams
  const status = sp.get('status')
  const grade = sp.get('grade')
  const city = sp.get('city')
  const query = sp.get('query')
  const searchId = sp.get('searchId')
  const page = Math.max(1, parseInt(sp.get('page') ?? '1', 10))
  const offset = (page - 1) * PAGE_SIZE

  try {
    const supabase = getSupabase()
    let q = supabase
      .from('leads')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1)

    if (status) q = q.eq('status', status)
    if (grade) q = q.eq('performance_grade', grade)
    if (city) q = q.ilike('city', `%${city}%`)
    if (query) q = q.ilike('name', `%${query}%`)
    if (searchId) q = q.eq('search_id', searchId)

    const { data, error, count } = await q

    if (error) throw new AppError(error.message, 'DATABASE_ERROR')

    return NextResponse.json({
      data: { leads: (data ?? []).map(rowToLead), total: count ?? 0, page },
      error: null,
    })
  } catch (err) {
    if (isAppError(err)) {
      return NextResponse.json(
        { data: null, error: { code: err.code, message: err.message } },
        { status: 500 }
      )
    }
    logger.error({ err }, 'GET /api/leads unexpected error')
    return NextResponse.json(
      { data: null, error: { code: 'INTERNAL_ERROR', message: 'Wewnętrzny błąd serwera' } },
      { status: 500 }
    )
  }
}
