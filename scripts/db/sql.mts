import { execFileSync } from 'node:child_process'

const CONTAINER = 'supabase_db_durein'

export function run(command: string, args: string[], input?: string) {
  return execFileSync(command, args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 1 << 26 })
}

export function sql(query: string, user = 'postgres') {
  const args = ['exec', '-i', CONTAINER, 'psql', '-h', '127.0.0.1', '-U', user, '-d', 'postgres']
  return run('docker', [...args, '-qAtX', '-v', 'ON_ERROR_STOP=1'], query).trim()
}

export function supabase(...args: string[]) {
  return run(process.execPath, ['scripts/supabase.mjs', ...args])
}

export function rows<T>(query: string): T[] {
  const { rows } = JSON.parse(supabase('db', 'query', '--output-format', 'json', '--agent', 'yes', query)) as {
    rows: T[]
  }
  return rows
}
