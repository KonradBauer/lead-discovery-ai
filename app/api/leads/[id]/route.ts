import { NextRequest, NextResponse } from 'next/server'
import { updateLeadSchema } from '@/lib/validators/lead'
import { getSupabase } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { AppError, isAppError } from '@/lib/errors'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function PATCH(req: NextRequest, { params }: RouteContext): Promise<NextResponse> {
  const { id } = await params

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json(
      { data: null, error: { code: 'VALIDATION_ERROR', message: 'Nieprawidłowe JSON body' } },
      { status: 400 }
    )
  }

  const parsed = updateLeadSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0].message } },
      { status: 400 }
    )
  }

  if (Object.keys(parsed.data).length === 0) {
    return NextResponse.json({ data: { id }, error: null })
  }

  try {
    const supabase = getSupabase()
    const { error } = await supabase.from('leads').update(parsed.data).eq('id', id)

    if (error) throw new AppError(error.message, 'DATABASE_ERROR')

    return NextResponse.json({ data: { id }, error: null })
  } catch (err) {
    if (isAppError(err)) {
      return NextResponse.json(
        { data: null, error: { code: err.code, message: err.message } },
        { status: 500 }
      )
    }
    logger.error({ err, id }, 'PATCH /api/leads/[id] unexpected error')
    return NextResponse.json(
      { data: null, error: { code: 'INTERNAL_ERROR', message: 'Wewnętrzny błąd serwera' } },
      { status: 500 }
    )
  }
}
