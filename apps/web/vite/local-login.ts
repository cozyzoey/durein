import type { ServerResponse } from 'node:http'
import { fileURLToPath } from 'node:url'

import { createClient } from '@supabase/supabase-js'
import { type Plugin, runnerImport } from 'vite'

import type { Module } from '@durein/platform/module'

const MODULES_FILE = fileURLToPath(new URL('../src/shared/config/modules.ts', import.meta.url))
const FEATURES_FILE = fileURLToPath(new URL('../src/shared/config/features.ts', import.meta.url))
const ACCOUNTS = {
  admin: '관리자 시험 계정',
  editor: '편집자 시험 계정',
  reader: '교인 시험 계정',
  pending: '승인 대기 시험 계정',
  rejected: '거절된 시험 계정',
}

type Role = keyof typeof ACCOUNTS

async function createLoginPath(
  url: string,
  key: string,
  role: Role,
  features: Pick<Module, 'id' | 'roles'>[],
  next: string,
) {
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const email = `local-${role}@example.com`
  const { data, error } = await supabase.auth.admin.generateLink({ type: 'magiclink', email })
  if (error) throw error
  const id = data.user.id

  const profile = await supabase.from('profiles').update({ role, display_name: ACCOUNTS[role] }).eq('id', id)
  if (profile.error) throw profile.error
  if (role === 'admin') {
    const members = features.flatMap((feature) =>
      Object.keys(feature.roles).map((name) => ({ module: feature.id, user_id: id, role: name })),
    )
    const { error } = await supabase.from('module_members').upsert(members, { ignoreDuplicates: true })
    if (error) throw error
  }
  const { hashed_token, verification_type } = data.properties
  const query = new URLSearchParams({ token_hash: hashed_token, type: verification_type, next })
  return `/auth/confirm?${query}`
}

function redirect(response: ServerResponse, path: string) {
  response.writeHead(302, { Location: path, 'Cache-Control': 'no-store' }).end()
}

export function localLogin(): Plugin {
  return {
    name: 'durein:local-login',
    apply: 'serve',
    configureServer(server) {
      const url = server.config.env.VITE_SUPABASE_URL
      const key = process.env.SUPABASE_SERVICE_ROLE_KEY
      if (!server.config.env.VITE_LOCAL_LOGIN || !key) return
      server.middlewares.use('/auth/local', async (request, response) => {
        const params = new URL(request.url ?? '', 'http://localhost').searchParams
        const role = params.get('role') ?? 'admin'
        try {
          if (!Object.hasOwn(ACCOUNTS, role)) throw new Error(`role은 ${Object.keys(ACCOUNTS).join(', ')} 중 하나예요.`)
          const [modules, base] = await Promise.all([
            runnerImport<{ MODULES: Module[] }>(MODULES_FILE),
            runnerImport<{ BASE_FEATURES: Module[] }>(FEATURES_FILE),
          ])
          const features = [...base.module.BASE_FEATURES, ...modules.module.MODULES]
          redirect(response, await createLoginPath(url, key, role as Role, features, params.get('next') ?? '/'))
        } catch (error) {
          server.config.logger.error(`[local-login] ${error instanceof Error ? error.message : error}`)
          redirect(response, '/login?error=1')
        }
      })
    },
  }
}
