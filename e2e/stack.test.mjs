import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import ts from 'typescript'

import { appEnv, assertLocalUrl, childEnv, MAGIC_LINK_TEMPLATE, stackConfig, stopArgs } from './stack.mjs'

const SOURCE = readFileSync(new URL('../supabase/config.jsonc', import.meta.url), 'utf8')
const E2E_URL = 'http://127.0.0.1:55321'

function parse(text) {
  const { config, error } = ts.parseConfigFileTextToJson('config.jsonc', text)
  assert.equal(error, undefined)
  return config
}

function withEnvFiles(files, run) {
  const dir = mkdtempSync(join(tmpdir(), 'durein-env-'))
  try {
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text)
    return run(dir)
  } finally {
    rmSync(dir, { recursive: true })
  }
}

test('전용 설정은 이름, 포트, 앱 주소, 로그인 메일만 원본과 다르다', () => {
  const expected = parse(SOURCE)
  expected.project_id = 'durein-e2e'
  expected.api.port = 55321
  expected.db.port = 55322
  expected.db.shadow_port = 55320
  expected.db.pooler.port = 55329
  expected.studio.port = 55323
  expected.local_smtp.port = 55324
  expected.analytics.port = 55327
  expected.auth.site_url = 'http://localhost:3100'
  expected.auth.additional_redirect_urls = [
    'http://127.0.0.1:3100/auth/callback',
    'http://localhost:3100/auth/callback',
  ]

  const config = parse(stackConfig(SOURCE))
  const { template, ...email } = config.auth.email
  assert.equal(template.magic_link.content_path, './supabase/templates/magic_link.html')
  assert.deepEqual({ ...config, auth: { ...config.auth, email } }, expected)
})

test('전용 설정의 로그인 메일에는 코드와 링크가 있다', () => {
  assert.match(MAGIC_LINK_TEMPLATE.replaceAll(/href="[^"]*"/g, ''), /\{\{ \.Token \}\}/)
  assert.ok(
    MAGIC_LINK_TEMPLATE.replaceAll('&amp;', '&').includes(
      'href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/me"',
    ),
  )
})

for (const [name, from, to] of [
  ['이름', '"project_id"', '"project"'],
  ['API 포트', '54321', '64321'],
  ['DB 포트', '54322', '64322'],
  ['메일 포트', '54324', '64324'],
  ['앱 주소', '"site_url": "http://localhost:3000"', '"site_url": "http://localhost:4000"'],
  ['메일 템플릿 자리', '"email": {', '"mail": {'],
]) {
  test(`설정 원본에서 찾아 바꾸지 못하면 멈춘다: ${name}`, () => {
    const changed = SOURCE.replaceAll(from, to)
    assert.notEqual(changed, SOURCE)
    assert.throws(() => stackConfig(changed), /config\.jsonc/)
  })
}

test('주소가 없거나 로컬 주소면 통과하고 앱에는 E2E 전용 주소를 넣는다', () => {
  for (const url of [undefined, 'http://127.0.0.1:54321', 'http://localhost:54321']) {
    assert.doesNotThrow(() => assertLocalUrl(url))
    const env = withEnvFiles({}, (dir) => appEnv({ VITE_SUPABASE_URL: url }, dir))
    assert.equal(env.VITE_SUPABASE_URL, E2E_URL)
    assert.match(env.VITE_SUPABASE_PUBLISHABLE_KEY, /^sb_publishable_/)
  }
})

test('로컬과 비슷한 주소와 잘못된 주소는 거부한다', () => {
  for (const url of [
    'https://example.supabase.co',
    'http://127.0.0.1.example.com',
    'http://localhost.example.com',
    'http://localhost@example.com',
    'http://127.0.0.1:54321@example.com',
    'http://example.com/?host=localhost',
    'http://example.com/#127.0.0.1',
    '127.0.0.1:54321',
    'localhost',
    'not a url',
  ]) {
    assert.throws(() => assertLocalUrl(url), /로컬 Supabase 주소가 아니/, url)
  }
})

test('허용한 환경 변수만 자식 프로세스에 넘긴다', () => {
  const blocked = [
    'SUPABASE_API_PORT',
    'SUPABASE_DB_PORT',
    'SUPABASE_AUTH_SITE_URL',
    'SUPABASE_DB_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'VERCEL',
    'ANTHROPIC_API_KEY',
    'CRON_SECRET',
    'SITE_URL',
    'NEVER_SEEN_BEFORE',
  ]
  const shell = {
    PATH: '/fake/bin',
    HOME: '/fake/home',
    ...Object.fromEntries(blocked.map((name) => [name, 'leaked'])),
  }
  for (const env of [childEnv(shell), withEnvFiles({}, (dir) => appEnv(shell, dir))]) {
    assert.deepEqual(
      Object.keys(env).filter((name) => blocked.includes(name)),
      [],
    )
    assert.ok(!Object.values(env).includes('leaked'))
    assert.equal(env.PATH, '/fake/bin')
    assert.equal(env.HOME, '/fake/home')
  }
})

test('환경 파일에 적힌 이름은 빈 값으로 넘기고 PATH와 E2E 주소는 덮지 않는다', () => {
  const files = {
    '.env': 'SUPABASE_SERVICE_ROLE_KEY=leaked\nPATH=/leaked\nVITE_SUPABASE_URL=https://example.supabase.co\n',
    '.env.local': 'export CRON_SECRET="leaked"\nPATH=/leaked\nFROM_LOCAL=leaked\n',
    '.env.development': 'VITE_SUPABASE_URL=http://127.0.0.1:54321\nVITE_FROM_DEVELOPMENT=leaked\n',
    '.env.development.local': "ANTHROPIC_API_KEY='leaked'\nVITE_FROM_DEVELOPMENT_LOCAL=leaked\n",
  }
  const env = withEnvFiles(files, (dir) => appEnv({ PATH: '/fake/bin', HOME: '/fake/home' }, dir))
  for (const name of [
    'SUPABASE_SERVICE_ROLE_KEY',
    'CRON_SECRET',
    'FROM_LOCAL',
    'VITE_FROM_DEVELOPMENT',
    'ANTHROPIC_API_KEY',
    'VITE_FROM_DEVELOPMENT_LOCAL',
  ]) {
    assert.equal(env[name], '', name)
  }
  assert.equal(env.PATH, '/fake/bin')
  assert.equal(env.HOME, '/fake/home')
  assert.equal(env.VITE_SUPABASE_URL, E2E_URL)
})

test('스택 삭제 대상은 항상 durein-e2e 하나다', () => {
  assert.deepEqual(stopArgs(), ['stop', '--project-id', 'durein-e2e', '--no-backup'])
})
