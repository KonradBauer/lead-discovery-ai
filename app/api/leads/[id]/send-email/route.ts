import { NextRequest, NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { parseEmailGenerated } from '@/lib/claude'
import { send } from '@/lib/mailer'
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

    const { data: lead, error: fetchError } = await supabase
      .from('leads')
      .select('id, email, status, email_generated, name')
      .eq('id', id)
      .single()

    if (fetchError || !lead) {
      return NextResponse.json(
        { data: null, error: { code: 'NOT_FOUND', message: 'Lead nie istnieje' } },
        { status: 404 }
      )
    }

    if (!lead.email) {
      return NextResponse.json(
        { data: null, error: { code: 'VALIDATION_ERROR', message: 'Lead nie ma adresu email — uzupełnij pole email' } },
        { status: 400 }
      )
    }

    const parsed = parseEmailGenerated(lead.email_generated)
    const subject = parsed?.subject ?? `Propozycja współpracy — ${lead.name}`
    const body = parsed?.body ?? lead.email_generated ?? ''

    await send({ to: lead.email, subject, text: body })

    const { error: logError } = await supabase.from('email_logs').insert({
      lead_id: id,
      subject,
      body,
      recipient_email: lead.email,
    })

    if (logError) {
      logger.warn({ leadId: id, err: logError }, 'Failed to insert email_log after send')
    }

    if (lead.status === 'new') {
      await supabase.from('leads').update({ status: 'contacted' }).eq('id', id)
    }

    logger.info({ leadId: id, toDomain: lead.email.split('@')[1] }, 'Email sent and logged')
    return NextResponse.json({ data: { sent: true, newStatus: lead.status === 'new' ? 'contacted' : lead.status }, error: null })
  } catch (err) {
    if (isAppError(err)) {
      const status = err.code === 'NOT_FOUND' ? 404 : err.code === 'VALIDATION_ERROR' ? 400 : 500
      return NextResponse.json(
        { data: null, error: { code: err.code, message: err.message } },
        { status }
      )
    }
    logger.error({ err, id }, 'POST /api/leads/[id]/send-email unexpected error')
    return NextResponse.json(
      { data: null, error: { code: 'INTERNAL_ERROR', message: 'Wewnętrzny błąd serwera' } },
      { status: 500 }
    )
  }
}
