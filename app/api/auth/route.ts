import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { logger } from '@/lib/logger'
import { AppError } from '@/lib/errors'

function computeSessionToken(password: string): string {
  return createHash('sha256').update(`lead-finder:${password}`).digest('hex')
}

export async function POST(request: NextRequest) {
  try {
    const adminPassword = process.env.ADMIN_PASSWORD
    if (!adminPassword) {
      throw new AppError('ADMIN_PASSWORD not configured', 'CONFIG_ERROR')
    }

    const body = await request.json() as { password?: unknown }

    if (typeof body.password !== 'string' || body.password.length === 0) {
      return NextResponse.json({ error: 'Nieprawidłowe dane' }, { status: 400 })
    }

    if (body.password !== adminPassword) {
      logger.warn({ event: 'auth_failed' }, 'Invalid login attempt')
      return NextResponse.json({ error: 'Nieprawidłowe hasło' }, { status: 401 })
    }

    const token = computeSessionToken(adminPassword)
    const response = NextResponse.json({ ok: true })

    response.cookies.set('admin_session', token, {
      httpOnly: true,
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60,
      path: '/',
      secure: process.env.NODE_ENV === 'production',
    })

    logger.info({ event: 'auth_success' }, 'Login successful')
    return response
  } catch (error) {
    if (error instanceof AppError) {
      logger.error({ code: error.code, message: error.message }, 'Auth error')
      return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
    }
    throw error
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true })
  response.cookies.delete('admin_session')
  return response
}
