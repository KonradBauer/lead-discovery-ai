import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { rowToLead } from '@/lib/types/lead'
import { buildExcel } from '@/lib/excel'
import { logger } from '@/lib/logger'
import { AppError, isAppError } from '@/lib/errors'

export async function GET(req: NextRequest): Promise<Response> {
  const sp = req.nextUrl.searchParams
  const status = sp.get('status')
  const grade = sp.get('grade')
  const city = sp.get('city')
  const query = sp.get('query')

  try {
    const supabase = getSupabase()
    let q = supabase
      .from('leads')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(2000)

    if (status) q = q.eq('status', status)
    if (grade) q = q.eq('performance_grade', grade)
    if (city) q = q.ilike('city', `%${city}%`)
    if (query) q = q.ilike('name', `%${query}%`)

    const { data, error } = await q
    if (error) throw new AppError(error.message, 'DATABASE_ERROR')

    const leads = (data ?? []).map(rowToLead)

    if (leads.length >= 2000) {
      logger.warn({ count: leads.length }, 'Excel export hit 2000-row limit — results may be truncated')
    }

    const buffer = await buildExcel(leads)
    const date = new Date().toISOString().slice(0, 10)

    logger.info({ count: leads.length, grade, status }, 'Excel export generated')

    return new Response(buffer as unknown as BodyInit, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="leady-${date}.xlsx"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (err) {
    logger.error({ err }, 'GET /api/leads/export error')
    if (isAppError(err)) {
      return new Response(
        JSON.stringify({ data: null, error: { code: err.code, message: err.message } }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }
    return new Response(
      JSON.stringify({ data: null, error: { code: 'INTERNAL_ERROR', message: 'Błąd eksportu' } }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}
