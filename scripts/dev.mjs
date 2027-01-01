import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseEnv } from 'node:util'

import { hasDocker, ROOT, runSupabase } from './supabase.mjs'

const WEB_DIR = join(ROOT, 'apps/web')
const ENV_FILES = ['.env', '.env.local', '.env.development', '.env.development.local']
const LOCAL_URLS = ['http://127.0.0.1:54321', 'http://localhost:54321']
const HAS_NATIVE_DB = process.platform === 'linux' || (process.platform === 'darwin' && process.arch === 'arm64')
const UNUSED_SERVICES = ['realtime', 'edge-runtime', 'logflare', 'vector', 'imgproxy', 'supavisor']

function log(message) {
  console.log(`[dev] ${message}`)
}

function appDbUrl() {
  const files = ENV_FILES.map((file) => join(WEB_DIR, file)).filter((file) => existsSync(file))
  const values = Object.assign({}, ...files.map((file) => parseEnv(readFileSync(file, 'utf8'))))
  return process.env.VITE_SUPABASE_URL ?? values.VITE_SUPABASE_URL
}

function isDockerOn() {
  return spawnSync('docker', ['info'], { stdio: 'ignore', timeout: 10_000 }).status === 0
}

function prepareDocker() {
  if (!hasDocker) {
    if (HAS_NATIVE_DB) return
    throw new Error(
      '이 컴퓨터에는 Docker가 필요해요. https://docs.docker.com/get-started/get-docker 에서 설치하고 켠 뒤 다시 실행하세요.',
    )
  }
  if (isDockerOn()) return
  log('Docker 켜기')
  spawnSync('docker', ['desktop', 'start'], { stdio: 'ignore', timeout: 180_000 })
  if (!isDockerOn()) throw new Error('Docker가 꺼져 있어요. Docker를 켜고 다시 실행하세요.')
}

function startDb() {
  log('로컬 DB 켜기. 처음에는 내려받느라 몇 분 걸려요.')
  const options = hasDocker ? ['--exclude', UNUSED_SERVICES.join(',')] : ['--runtime', 'native']
  const { status, stdout, stderr } = runSupabase(['start', ...options, '--output-format', 'json'])
  if (status !== 0) throw new Error(`로컬 DB를 켜지 못했어요.\n${stderr}${stdout}`)
  const result = JSON.parse(stdout)
  return (result.env ?? result).SERVICE_ROLE_KEY
}

function updateDb() {
  const { status, stdout, stderr } = runSupabase(['migration', 'up', '--output-format', 'json'])
  if (status === 0) return
  log(
    `로컬 DB의 표가 지금 코드와 달라요. pnpm supabase db reset으로 다시 만드세요. 로컬에서 넣은 자료는 지워져요.\n${stderr}${stdout}`,
  )
}

function startApp(env) {
  const app = spawn(
    process.execPath,
    [join(WEB_DIR, 'node_modules/vite/bin/vite.js'), 'dev', ...process.argv.slice(2)],
    {
      cwd: WEB_DIR,
      env: { ...process.env, ...env },
      stdio: 'inherit',
    },
  )
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => app.kill(signal))
  app.on('exit', (code) => process.exit(code ?? 0))
}

function prepareLocalDb() {
  prepareDocker()
  const key = startDb()
  updateDb()
  return { SUPABASE_SERVICE_ROLE_KEY: key, VITE_LOCAL_LOGIN: '1' }
}

try {
  const url = appDbUrl()
  const isLocal = LOCAL_URLS.includes(url)
  if (!isLocal) log(`로컬 DB 대신 ${url}에 연결해요.`)
  startApp(isLocal ? prepareLocalDb() : {})
} catch (error) {
  console.error(`[dev] ${error.message}`)
  process.exitCode = 1
}
