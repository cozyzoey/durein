import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || ''
const supabaseApiKey = import.meta.env.VITE_SUPABASE_API_KEY || ''

if (!supabaseUrl || !supabaseApiKey) {
  throw new Error('Supabase 환경 변수가 설정되지 않았습니다.')
}

export const supabase = createClient(supabaseUrl, supabaseApiKey)
