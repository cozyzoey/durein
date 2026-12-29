import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseEnv } from 'node:util'

export const E2E_SUPABASE_URL = 'http://127.0.0.1:55321'
const E2E_DB = { url: E2E_SUPABASE_URL, key: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH' }
const PROJECT_ID = 'durein-e2e'

export const MAGIC_LINK_TEMPLATE = `<p>로그인 코드: {{ .Token }}</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=email&amp;next=/me">로그인</a></p>
`

const EMAIL_SECTION = '"email": {'
const REQUIRED = [
  '"project_id": "durein"',
  '"port": 54321',
  '"port": 54322',
  '"shadow_port": 54320',
  '"port": 54323',
  '"port": 54324',
  '"port": 54327',
  '"port": 54329',
  '"site_url": "http://localhost:3000"',
  EMAIL_SECTION,
]
const TEMPLATE_SETTING = '"template": { "magic_link": { "content_path": "./supabase/templates/magic_link.html" } },'

const ALLOWED_ENV = [
  'PATH',
  'HOME',
  'USER',
  'SHELL',
  'TERM',
  'TMPDIR',
  'TMP',
  'TEMP',
  'LANG',
  'LC_ALL',
  'CI',
  'DOCKER_HOST',
  'DOCKER_CONTEXT',
  'DOCKER_CONFIG',
  'DOCKER_CERT_PATH',
  'DOCKER_TLS_VERIFY',
  'XDG_CACHE_HOME',
  'XDG_CONFIG_HOME',
  'XDG_RUNTIME_DIR',
  'PNPM_HOME',
  'COREPACK_HOME',
  'PLAYWRIGHT_BROWSERS_PATH',
]

export function stackConfig(source) {
  for (const text of REQUIRED) {
    if (source.split(text).length !== 2) {
      throw new Error(`supabase/config.jsonc에 ${text} 자리가 하나가 아니에요. e2e/stack.mjs를 설정에 맞게 고치세요.`)
    }
  }
  return source
    .replace('"project_id": "durein"', `"project_id": "${PROJECT_ID}"`)
    .replaceAll(/\b543(\d\d)\b/g, '553$1')
    .replaceAll(/(localhost|127\.0\.0\.1):3000\b/g, '$1:3100')
    .replace(EMAIL_SECTION, `${EMAIL_SECTION}\n      ${TEMPLATE_SETTING}`)
}

export function assertLocalUrl(url) {
  if (url === undefined) return
  const parsed = URL.canParse(url) ? new URL(url) : undefined
  if (/^https?:$/.test(parsed?.protocol ?? '') && ['127.0.0.1', 'localhost'].includes(parsed?.hostname ?? '')) return
  throw new Error('VITE_SUPABASE_URL이 로컬 Supabase 주소가 아니에요. 셸에서 이 변수를 지우고 다시 실행하세요.')
}

export function childEnv(shell) {
  return Object.fromEntries(ALLOWED_ENV.filter((name) => shell[name] !== undefined).map((name) => [name, shell[name]]))
}

export function appEnv(shell, dir, { url, key } = E2E_DB) {
  const names = readdirSync(dir)
    .filter((file) => file.startsWith('.env'))
    .flatMap((file) => Object.keys(parseEnv(readFileSync(join(dir, file), 'utf8'))))
  return {
    ...Object.fromEntries(names.map((name) => [name, ''])),
    ...childEnv(shell),
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: key,
  }
}

export function stopArgs() {
  return ['stop', '--project-id', PROJECT_ID, '--no-backup']
}
