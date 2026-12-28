import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { connect, createServer } from 'node:net'
import { constants } from 'node:os'
import { join, resolve } from 'node:path'

import { appEnv, assertLocalUrl, childEnv, MAGIC_LINK_TEMPLATE, stackConfig, stopArgs } from './stack.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const SOURCE = join(ROOT, 'supabase')
const STACK = join(ROOT, 'e2e/.stack')
const BIN = join(ROOT, 'node_modules/.bin')
const LOCK_PORT = 3199
const APP_PORT = 3100
const EXCLUDED_SERVICES = [
  'studio',
  'realtime',
  'edge-runtime',
  'logflare',
  'vector',
  'imgproxy',
  'postgres-meta',
  'storage-api',
  'supavisor',
]

class StepError extends Error {
  constructor(message, exitCode = 1) {
    super(message)
    this.exitCode = exitCode
  }
}

const env = childEnv(process.env)
let child
let interruptedBy

function interrupt(signal) {
  interruptedBy ??= signal
  child?.kill('SIGINT')
}

function assertNotInterrupted() {
  if (interruptedBy) throw new StepError('중단했어요.', 128 + constants.signals[interruptedBy])
}

function terminalClosed() {
  return interruptedBy === 'SIGHUP'
}

function log(message) {
  if (!terminalClosed()) console.log(`[e2e] ${message}`)
}

function spawnStep(command, args, options) {
  const step = spawn(command, args, { env, stdio: 'inherit', detached: true, ...options })
  const exit = once(step, 'exit').then(
    ([code]) => code ?? 1,
    () => 1,
  )
  return { step, exit }
}

async function run(name, command, args, options) {
  assertNotInterrupted()
  log(name)
  const { step, exit } = spawnStep(command, args, options)
  child = step
  const code = await exit
  child = undefined
  assertNotInterrupted()
  if (code !== 0) throw new StepError(`${name} 단계가 실패했어요.`, code)
}

async function lock() {
  const server = createServer()
  try {
    await once(server.listen(LOCK_PORT, '127.0.0.1'), 'listening')
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error
    throw new StepError(`E2E가 이미 실행 중이에요(${LOCK_PORT}번 포트). 끝난 뒤 다시 실행하세요.`)
  }
  return server
}

async function isOpen(host) {
  const socket = connect(APP_PORT, host)
  try {
    await once(socket, 'connect')
    return true
  } catch {
    return false
  } finally {
    socket.destroy()
  }
}

async function assertPortFree() {
  const open = await Promise.all(['127.0.0.1', '::1'].map(isOpen))
  if (open.includes(true)) {
    throw new StepError(`${APP_PORT}번 포트를 다른 프로그램이 쓰고 있어요. 그 서버를 끄고 다시 실행하세요.`)
  }
}

async function assertDocker() {
  const code = await spawnStep('docker', ['info'], { stdio: 'ignore', timeout: 10_000, killSignal: 'SIGKILL' }).exit
  assertNotInterrupted()
  if (code !== 0) throw new StepError('Docker에 연결할 수 없어요. Docker를 켜고 다시 실행하세요.')
}

function prepareStack() {
  const target = join(STACK, 'supabase')
  const config = stackConfig(readFileSync(join(SOURCE, 'config.jsonc'), 'utf8'))
  rmSync(STACK, { recursive: true, force: true })
  mkdirSync(join(target, 'templates'), { recursive: true })
  writeFileSync(join(target, 'config.jsonc'), config)
  writeFileSync(join(target, 'templates/magic_link.html'), MAGIC_LINK_TEMPLATE)
  for (const name of ['migrations', 'seed.sql']) cpSync(join(SOURCE, name), join(target, name), { recursive: true })
}

async function removeStack() {
  log('E2E 스택 지우기')
  const stdio = terminalClosed() ? 'ignore' : 'inherit'
  const code = await spawnStep(join(BIN, 'supabase'), stopArgs(), { cwd: STACK, stdio }).exit
  if (code !== 0) throw new StepError('E2E 스택을 지우지 못했어요.', code)
}

async function test() {
  await run('E2E 스택 시작', join(BIN, 'supabase'), ['start', '--exclude', EXCLUDED_SERVICES.join(',')], { cwd: STACK })
  await run('Chromium 준비', join(BIN, 'playwright'), ['install', '--only-shell', 'chromium'], { cwd: ROOT })
  await run('시험', join(BIN, 'playwright'), ['test', ...process.argv.slice(2)], {
    cwd: ROOT,
    env: appEnv(process.env, join(ROOT, 'apps/web')),
  })
}

function report(error) {
  if (!terminalClosed()) console.error(`[e2e] ${error instanceof Error ? error.message : error}`)
}

async function main() {
  assertLocalUrl(process.env.VITE_SUPABASE_URL)
  const lockServer = await lock()
  try {
    await assertPortFree()
    await assertDocker()
    prepareStack()
    await removeStack()
    try {
      await test()
    } catch (error) {
      await removeStack().catch(report)
      throw error
    }
    await removeStack()
  } finally {
    lockServer.close()
  }
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, interrupt)

try {
  await main()
} catch (error) {
  report(error)
  process.exitCode = error instanceof StepError ? error.exitCode : 1
}
