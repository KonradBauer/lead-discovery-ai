import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'

export const runtime = 'nodejs'

function getExpectedToken(): string | null {
  const password = process.env.ADMIN_PASSWORD
  if (!password) return null
  return createHash('sha256').update(`lead-finder:${password}`).digest('hex')
}

export function middleware(request: NextRequest) {
  const sessionCookie = request.cookies.get('admin_session')
  const expectedToken = getExpectedToken()

  if (!expectedToken || !sessionCookie?.value || sessionCookie.value !== expectedToken) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!login|api/auth|_next/static|_next/image|favicon.ico).*)'],
}
