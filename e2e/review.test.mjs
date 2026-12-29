import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { test } from 'node:test'

import { assertDevUrl, DEV_SUPABASE_URL, LOGIN_DIR, loginDir, readReviewEnv, reviewAppEnv } from './review-env.mjs'

const PRODUCTION_URL = 'https://qgnwcelzkqaccftkyqrl.supabase.co'
const KEY = 'sb_publishable_test'

function withDir(run) {
  const dir = mkdtempSync(join(tmpdir(), 'durein-review-'))
  try {
    return run(dir)
  } finally {
    rmSync(dir, { recursive: true })
  }
}

test('개발용 DB 주소만 받는다', () => {
  assert.doesNotThrow(() => assertDevUrl(DEV_SUPABASE_URL))
  for (const url of [
    undefined,
    '',
    PRODUCTION_URL,
    'http://127.0.0.1:54321',
    `${DEV_SUPABASE_URL}.example.com`,
    `${PRODUCTION_URL}/?${DEV_SUPABASE_URL}`,
  ]) {
    assert.throws(() => assertDevUrl(url), /개발용 DB/, url)
  }
})

test('셸이나 설정 파일에 운영 주소가 있으면 앱 환경을 만들지 않는다', () => {
  withDir((dir) => {
    assert.throws(() => reviewAppEnv({ VITE_SUPABASE_URL: PRODUCTION_URL }, { key: KEY }, dir), /개발용 DB/)
    assert.throws(() => reviewAppEnv({}, { url: PRODUCTION_URL, key: KEY }, dir), /개발용 DB/)
  })
})

test('앱 폴더의 환경 파일에 운영 값이 있어도 개발용 DB에 붙고 비밀값은 비운다', () => {
  withDir((dir) => {
    writeFileSync(join(dir, '.env.local'), `VITE_SUPABASE_URL=${PRODUCTION_URL}\nSUPABASE_SERVICE_ROLE_KEY=leaked\n`)
    const env = reviewAppEnv({ PATH: '/fake/bin' }, { key: KEY }, dir)
    assert.equal(env.VITE_SUPABASE_URL, DEV_SUPABASE_URL)
    assert.equal(env.VITE_SUPABASE_PUBLISHABLE_KEY, KEY)
    assert.equal(env.SUPABASE_SERVICE_ROLE_KEY, '')
  })
})

test('설정 파일에 공개 키가 아닌 키가 있거나 값이 빠지면 멈춘다', () => {
  withDir((dir) => {
    const file = join(dir, 'review.env')
    assert.throws(() => readReviewEnv(file), /VITE_SUPABASE_PUBLISHABLE_KEY/)
    writeFileSync(file, `VITE_SUPABASE_PUBLISHABLE_KEY=${KEY}\n`)
    assert.throws(() => readReviewEnv(file), /REVIEW_PASSWORD/)
    writeFileSync(file, 'VITE_SUPABASE_PUBLISHABLE_KEY=sb_secret_test\nREVIEW_PASSWORD=x\n')
    assert.throws(() => readReviewEnv(file), /공개 키/)
  })
})

test('Vite는 운영 주소로 켜지지 않는다', () => {
  withDir((home) => {
    const { status, stderr } = spawnSync(
      process.execPath,
      ['node_modules/vite/bin/vite.js', 'dev', '--port', '3298', '--config', '../../e2e/vite.review.config.ts'],
      {
        cwd: join(import.meta.dirname, '../apps/web'),
        env: { PATH: process.env.PATH, HOME: home, VITE_SUPABASE_URL: PRODUCTION_URL },
        encoding: 'utf8',
        timeout: 30_000,
      },
    )
    assert.equal(status, 1)
    assert.match(stderr, /개발용 DB/)
  })
})

test('로그인 파일은 개발 서버가 내줄 수 있는 레포 폴더 밖에 둔다', () => {
  assert.match(relative(resolve(import.meta.dirname, '..'), LOGIN_DIR), /^\.\./)
})

test('로그인 파일은 워크트리마다 다른 폴더에 둔다', () => {
  assert.notEqual(loginDir('/work/durein/a-b'), loginDir('/work/durein-a/b'))
})
