import { mkdtempSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

import { createClient } from '@supabase/supabase-js'

import { run } from './sql.mts'

const BUCKET = 'db-backups'
const { SUPABASE_DB_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
if (!SUPABASE_DB_URL || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error('운영 DB 접속 정보가 없어요.')

const remote = `--remote=${SUPABASE_DB_URL}`
const storage = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }).storage

function supabase(...args: string[]) {
  try {
    return run('pnpm', ['exec', 'supabase', ...args, remote, '--yes'])
  } catch (error) {
    const { stdout = '', stderr = '' } = error as { stdout?: string; stderr?: string }
    console.error(`supabase ${args.join(' ')} 실패\n${stdout}${stderr}`.replaceAll(SUPABASE_DB_URL!, '***'))
    process.exit(1)
  }
}

async function backup() {
  const { error: missing } = await storage.getBucket(BUCKET)
  if (missing) {
    const { error } = await storage.createBucket(BUCKET, { public: false })
    if (error) throw error
  }
  const dir = mkdtempSync(join(process.env.RUNNER_TEMP ?? '/tmp', 'db-'))
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  for (const [name, flags] of [
    ['schema.sql', []],
    ['data.sql', ['--data-only', '--use-copy']],
  ] as const) {
    const file = join(dir, name)
    supabase('db', 'dump', ...flags, '--file', file)
    const { error } = await storage
      .from(BUCKET)
      .upload(`${stamp}/${name}.gz`, gzipSync(readFileSync(file)), { contentType: 'application/gzip' })
    if (error) throw error
  }
  console.log(`백업: ${BUCKET}/${stamp}`)
}

const plan = supabase('db', 'push', '--dry-run', '--output-format', 'json')
const pending = plan.match(/\d{14}_\w+\.sql/g) ?? []
if (pending.length) {
  await backup()
  supabase('db', 'push')
  console.log(`적용: ${pending.join(', ')}`)
} else {
  console.log('적용할 DB 변경이 없어요.')
}
