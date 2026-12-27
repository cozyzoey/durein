import { execFileSync } from 'node:child_process'

const CONTAINER = 'supabase_db_durein'

export function run(command: string, args: string[], input?: string) {
  return execFileSync(command, args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 1 << 26 })
}

export function sql(query: string, user = 'postgres') {
  const args = ['exec', '-i', CONTAINER, 'psql', '-h', '127.0.0.1', '-U', user, '-d', 'postgres']
  return run('docker', [...args, '-qAtX', '-v', 'ON_ERROR_STOP=1'], query).trim()
}

export function rows<T>(query: string): T[] {
  return JSON.parse(sql(`select coalesce(json_agg(q), '[]') from (${query}) q`)) as T[]
}
