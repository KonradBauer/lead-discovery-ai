import { NextRequest, NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { send } from '@/lib/mailer'
import { logger } from '@/lib/logger'
import { AppError, isAppError } from '@/lib/errors'

interface RouteContext {
  params: Promise<{ id: string }>
}

function parseEmailGenerated(raw: string | null): { subject: string; body: string } | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as { subject?: unknown; body?: unknown }
    if (typeof parsed.subject === 'string' && typeof parsed.body === 'string') {
      return { subject: parsed.subject, body: parsed.body }
    }
    return null
  } catch {
    return null
  }
}

export async function POST(req: NextRequest, { params }: RouteContext): Promise<NextResponse> {
  const { id } = await params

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

    await supabase.from('email_logs').insert({
      lead_id: id,
      subject,
      body,
      recipient_email: lead.email,
    })

    if (lead.status === 'new') {
      await supabase.from('leads').update({ status: 'contacted' }).eq('id', id)
    }

    logger.info({ leadId: id, to: lead.email }, 'Email sent and logged')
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
