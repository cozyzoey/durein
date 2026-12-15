import { type NextRequest, NextResponse } from 'next/server'

import { updateSession } from '@/shared/lib/supabase/proxy'

const PROTECTED = [/^\/bulletins\/new$/, /^\/bulletins\/[^/]+\/edit$/, /^\/settings(\/|$)/, /^\/me$/, /^\/people(\/|$)/]

export async function proxy(request: NextRequest) {
  const { response, userId } = await updateSession(request)
  const { pathname, search } = request.nextUrl
  if (!userId && PROTECTED.some((pattern) => pattern.test(pathname))) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.search = `?next=${encodeURIComponent(pathname + search)}`
    return NextResponse.redirect(url)
  }
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|fonts/|favicon.ico|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2)$).*)'],
}
