import { type NextRequest, NextResponse } from 'next/server'

import { createClient } from '@/shared/lib/supabase/server'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  await supabase.auth.signOut()
  return NextResponse.redirect(new URL('/bulletins', request.nextUrl.origin), { status: 303 })
}
