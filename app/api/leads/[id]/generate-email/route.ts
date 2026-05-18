import { NextRequest, NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { generateColdEmail } from '@/lib/claude'
import { rowToLead } from '@/lib/types/lead'
import { logger } from '@/lib/logger'
import { AppError, isAppError } from '@/lib/errors'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function POST(req: NextRequest, { params }: RouteContext): Promise<NextResponse> {
  const { id } = await params

  if (!UUID_RE.test(id)) {
    return NextResponse.json(
      { data: null, error: { code: 'NOT_FOUND', message: 'Lead nie istnieje' } },
      { status: 404 }
    )
  }

  try {
    const supabase = getSupabase()

    const { data: leadRow, error: fetchError } = await supabase
      .from('leads')
      .select('*')
      .eq('id', id)
      .single()

    if (fetchError || !leadRow) {
      return NextResponse.json(
        { data: null, error: { code: 'NOT_FOUND', message: 'Lead nie istnieje' } },
        { status: 404 }
      )
    }

    const lead = rowToLead(leadRow)
    const generated = await generateColdEmail(lead)

    const { error: updateError } = await supabase
      .from('leads')
      .update({ email_generated: JSON.stringify(generated) })
      .eq('id', id)

    if (updateError) throw new AppError(updateError.message, 'DATABASE_ERROR')

    logger.info({ leadId: id }, 'Email generated and saved')
    return NextResponse.json({ data: generated, error: null })
  } catch (err) {
    if (isAppError(err)) {
      return NextResponse.json(
        { data: null, error: { code: err.code, message: err.message } },
        { status: err.code === 'NOT_FOUND' ? 404 : 500 }
      )
    }
    logger.error({ err, id }, 'POST /api/leads/[id]/generate-email unexpected error')
    return NextResponse.json(
      { data: null, error: { code: 'INTERNAL_ERROR', message: 'Wewnętrzny błąd serwera' } },
      { status: 500 }
    )
  }
}
