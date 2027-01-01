import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

import { DEV_SUPABASE_URL, LOGIN_DIR, readReviewEnv, reviewAppEnv } from './review-env.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const DIR = join(ROOT, 'e2e/.review')
const LOG = join(DIR, 'app.log')
const GROUP_FILE = join(DIR, 'app.pid')
const PORT = 3200
const APP_URL = `http://localhost:${PORT}`
const VITE_CONFIG = '../../e2e/vite.review.config.ts'
const APP_TIMEOUT = 120_000
const ROLES = ['admin', 'editor', 'pending']

function log(message) {
  console.log(`[review] ${message}`)
}

function git(...args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
}

function assertSameSchema() {
  const changed =
    git('diff', '--name-only', 'origin/main...HEAD', '--', 'supabase/migrations') ||
    git('status', '--porcelain', '--', 'supabase/migrations')
  if (!changed) return
  throw new Error(
    `표나 함수를 바꾸는 작업은 개발용 DB로 리뷰할 수 없어요. 로컬 DB로 띄우고, E2E를 먼저 돌린 뒤 리뷰받으세요.\n${changed}`,
  )
}

function readGroup() {
  return existsSync(GROUP_FILE) ? Number(readFileSync(GROUP_FILE, 'utf8')) : undefined
}

function isRunning(group) {
  return Boolean(group) && spawnSync('pgrep', ['-g', String(group), '-f', VITE_CONFIG]).status === 0
}

async function respond() {
  try {
    return await fetch(`${APP_URL}/login`, { signal: AbortSignal.timeout(APP_TIMEOUT) })
  } catch {
    return undefined
  }
}

async function startApp(env) {
  if (await respond()) {
    throw new Error(
      `${PORT}번 포트를 다른 워크트리의 리뷰용 앱이나 다른 프로그램이 쓰고 있어요. 그쪽을 끄고 다시 실행하세요.`,
    )
  }
  log('앱 켜기')
  const output = openSync(LOG, 'w')
  const app = spawn(
    'pnpm',
    ['--filter', '@durein/web', 'dev', '--port', String(PORT), '--strictPort', '--config', VITE_CONFIG],
    {
      cwd: ROOT,
      env,
      stdio: ['ignore', output, output],
      detached: true,
    },
  )
  app.on('error', () => {})
  app.unref()
  if (!app.pid) throw new Error('pnpm을 실행하지 못했어요.')
  writeFileSync(GROUP_FILE, String(app.pid))
  const deadline = Date.now() + APP_TIMEOUT
  while (!(await respond())?.ok) {
    if (app.exitCode !== null || Date.now() > deadline) {
      await stopApp()
      throw new Error(`앱이 켜지지 않았어요. ${LOG}를 보세요.`)
    }
    await sleep(500)
  }
}

async function stopApp() {
  const group = readGroup()
  for (let count = 0; isRunning(group); count++) {
    if (count === 40) throw new Error('앱을 끄지 못했어요.')
    if (count === 0) process.kill(-group, 'SIGTERM')
    if (count === 20) process.kill(-group, 'SIGKILL')
    await sleep(250)
  }
  rmSync(GROUP_FILE, { force: true })
}

async function logIn(role, { key, password }) {
  const { createServerClient } = createRequire(join(ROOT, 'packages/platform/package.json'))('@supabase/ssr')
  const jar = new Map()
  const { auth } = createServerClient(DEV_SUPABASE_URL, key, {
    cookies: {
      getAll: () => [...jar].map(([name, { value }]) => ({ name, value })),
      setAll: (cookies) => cookies.forEach(({ name, value, options }) => jar.set(name, { value, options })),
    },
  })
  const email = `review-${role}@example.com`
  const { error } = await auth.signInWithPassword({ email, password })
  if (error) throw new Error(`${email}로 로그인하지 못했어요. ${error.message}`)
  const cookies = [...jar].map(([name, { value, options }]) => ({
    name,
    value,
    domain: 'localhost',
    path: '/',
    expires: Math.floor(Date.now() / 1000) + options.maxAge,
    httpOnly: false,
    secure: false,
    sameSite: 'Lax',
  }))
  const file = join(LOGIN_DIR, `${role}.json`)
  writeFileSync(file, JSON.stringify({ cookies, origins: [] }), { mode: 0o600 })
  log(`${role} 로그인 파일: ${file}`)
}

async function start() {
  assertSameSchema()
  const review = readReviewEnv()
  const env = reviewAppEnv(process.env, review)
  mkdirSync(DIR, { recursive: true })
  if (!isRunning(readGroup())) await startApp(env)
  log(`앱: ${APP_URL} (DB: durein-dev)`)
  mkdirSync(LOGIN_DIR, { recursive: true, mode: 0o700 })
  try {
    for (const role of ROLES) await logIn(role, review)
  } catch (error) {
    await stop()
    throw error
  }
  log('끄기: pnpm review:stop')
}

async function stop() {
  if (!existsSync(GROUP_FILE)) return log('이 워크트리에서 띄운 리뷰용 앱이 없어요.')
  await stopApp()
  rmSync(LOGIN_DIR, { recursive: true, force: true })
  rmSync(DIR, { recursive: true, force: true })
  log('리뷰용 앱을 껐어요.')
}

const command = { start, stop }[process.argv[2]]

try {
  if (!command) throw new Error('pnpm review:start 또는 pnpm review:stop으로 실행하세요.')
  await command()
} catch (error) {
  console.error(`[review] ${error.message}`)
  process.exitCode = 1
}
