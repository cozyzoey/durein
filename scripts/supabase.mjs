import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'

export const ROOT = resolve(import.meta.dirname, '..')
const CLI = join(ROOT, 'node_modules/supabase/dist/supabase.js')

export const hasDocker = !spawnSync('docker', ['--version'], { stdio: 'ignore' }).error

export function runSupabase(args, options) {
  const env = hasDocker ? process.env : { ...process.env, SUPABASE_EXPERIMENTAL_STACK_ENABLED: '1' }
  return spawnSync(process.execPath, [CLI, ...args], {
    cwd: ROOT,
    env,
    encoding: 'utf8',
    maxBuffer: 1 << 26,
    ...options,
  })
}

if (process.argv[1] === import.meta.filename) {
  process.exitCode = runSupabase(process.argv.slice(2), { stdio: 'inherit' }).status ?? 1
}
