import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseEnv } from 'node:util'

import { appEnv } from './stack.mjs'

export const DEV_SUPABASE_URL = 'https://uyctnvnmaqfxffclkorq.supabase.co'
const ROOT = resolve(import.meta.dirname, '..')
const WEB_DIR = join(ROOT, 'apps/web')
const CONFIG_DIR = join(homedir(), '.config/durein')
export const REVIEW_ENV_FILE = join(CONFIG_DIR, 'review.env')
export const LOGIN_DIR = loginDir(ROOT)

export function loginDir(root) {
  return join(CONFIG_DIR, 'review-login', createHash('sha256').update(root).digest('hex'))
}

export function assertDevUrl(url) {
  if (url === DEV_SUPABASE_URL) return
  throw new Error('리뷰용 앱은 개발용 DB(durein-dev)로만 켤 수 있어요. VITE_SUPABASE_URL을 지우고 다시 실행하세요.')
}

export function readReviewEnv(file = REVIEW_ENV_FILE) {
  const values = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}
  for (const name of ['VITE_SUPABASE_PUBLISHABLE_KEY', 'REVIEW_PASSWORD']) {
    if (!values[name]) throw new Error(`${file}에 ${name} 값이 없어요. README의 "리뷰용 앱"대로 적으세요.`)
  }
  if (!values.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_')) {
    throw new Error(`${file}의 VITE_SUPABASE_PUBLISHABLE_KEY에는 sb_publishable_로 시작하는 공개 키만 적으세요.`)
  }
  return { url: values.VITE_SUPABASE_URL, key: values.VITE_SUPABASE_PUBLISHABLE_KEY, password: values.REVIEW_PASSWORD }
}

export function reviewAppEnv(shell, { url, key }, dir = WEB_DIR) {
  for (const given of [shell.VITE_SUPABASE_URL, url]) if (given !== undefined) assertDevUrl(given)
  return { ...appEnv(shell, dir, { url: DEV_SUPABASE_URL, key }), NODE_ENV: 'production' }
}
