import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

import { DB_CONTAINER, expect, makeEditor, newEmail, readJson, runSql, SUPABASE_URL, test as base } from './helpers.ts'

const AUTH_CONTAINER = 'supabase_auth_durein-e2e'

type Notice = { kind: string; id: string }
type Webhook = { url: string; received: unknown[] }
type KakaoUser = { id: number; email?: string }
type Auth = { url: string }

function hostFromDb() {
  if (process.platform !== 'linux') return 'host.docker.internal'
  const gateway = '{{range .NetworkSettings.Networks}}{{.Gateway}}{{end}}'
  return execFileSync('docker', ['inspect', '-f', gateway, DB_CONTAINER], { encoding: 'utf8' }).trim()
}

function docker(...args: string[]) {
  return execFileSync('docker', args, { encoding: 'utf8' }).trim()
}

function kakaoProfile({ id, email }: KakaoUser) {
  return {
    id,
    kakao_account: { profile: {}, email, is_email_valid: Boolean(email), is_email_verified: Boolean(email) },
  }
}

async function startKakao() {
  const server = createServer(async (request, response) => {
    const chunks: Buffer[] = []
    for await (const chunk of request) chunks.push(chunk as Buffer)
    const code = new URLSearchParams(Buffer.concat(chunks).toString()).get('code')
    const user = request.headers.authorization?.replace('Bearer ', '')
    response.setHeader('content-type', 'application/json')
    response.end(
      JSON.stringify(
        user
          ? kakaoProfile(JSON.parse(Buffer.from(user, 'base64url').toString()) as KakaoUser)
          : { access_token: code, token_type: 'bearer', expires_in: 3600 },
      ),
    )
  })
  await once(server.listen(0), 'listening')
  return server
}

const test = base.extend<{ webhook: Webhook }, { auth: Auth }>({
  auth: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, provide) => {
      const kakao = await startKakao()
      const [source] = JSON.parse(docker('inspect', AUTH_CONTAINER)) as {
        Config: { Env: string[]; Image: string }
        NetworkSettings: { Networks: Record<string, unknown> }
      }[]
      const env = [
        ...source.Config.Env.filter((line) => !line.startsWith('PATH=')),
        'GOTRUE_MAILER_AUTOCONFIRM=false',
        'GOTRUE_RATE_LIMIT_EMAIL_SENT=1000',
        'GOTRUE_EXTERNAL_KAKAO_ENABLED=true',
        'GOTRUE_EXTERNAL_KAKAO_EMAIL_OPTIONAL=true',
        'GOTRUE_EXTERNAL_KAKAO_CLIENT_ID=e2e',
        'GOTRUE_EXTERNAL_KAKAO_SECRET=e2e',
        'GOTRUE_EXTERNAL_KAKAO_REDIRECT_URI=http://localhost:3100/auth/callback',
        `GOTRUE_EXTERNAL_KAKAO_URL=http://${hostFromDb()}:${(kakao.address() as AddressInfo).port}`,
      ]
      const container = docker(
        ...['run', '--detach', '--rm', '--publish', '127.0.0.1::9999'],
        ...['--label', 'com.supabase.cli.project=durein-e2e'],
        ...['--network', Object.keys(source.NetworkSettings.Networks)[0]],
        ...env.flatMap((line) => ['--env', line]),
        source.Config.Image,
      )
      try {
        const url = `http://${docker('port', container, '9999/tcp').split('\n')[0]}`
        await expect
          .poll(() =>
            fetch(`${url}/health`).then(
              ({ status }) => status,
              () => 0,
            ),
          )
          .toBe(200)
        await provide({ url })
      } finally {
        docker('rm', '--force', container)
        kakao.close()
      }
    },
    { scope: 'worker' },
  ],

  // eslint-disable-next-line no-empty-pattern
  webhook: async ({}, provide) => {
    const received: unknown[] = []
    const server = createServer(async (request, response) => {
      const chunks: Buffer[] = []
      for await (const chunk of request) chunks.push(chunk as Buffer)
      const type = request.headers['content-type']
      received.push({ method: request.method, type, body: JSON.parse(Buffer.concat(chunks).toString()) })
      response.end()
    })
    await once(server.listen(0), 'listening')
    await provide({ url: `http://${hostFromDb()}:${(server.address() as AddressInfo).port}/notify`, received })
    server.close()
  },
})

test.afterEach(() => {
  setWebhookUrl(null)
})

function setWebhookUrl(url: string | null) {
  runSql(`delete from vault.secrets where name = 'orca_notify_url';`)
  if (url) runSql(`select vault.create_secret(:'url', 'orca_notify_url');`, { url })
}

function sentCount() {
  return Number(runSql(`select coalesce(pg_sequence_last_value('net.http_request_queue_id_seq'), 0);`))
}

function asRequests(...notices: Notice[]) {
  return notices.map((body) => ({ method: 'POST', type: 'application/json', body }))
}

async function post(path: string, body: object, headers: Record<string, string> = {}) {
  return fetch(`${SUPABASE_URL}${path}`, {
    method: 'POST',
    headers: {
      apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
      'content-type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  })
}

async function sendFeedback() {
  const content = newEmail('feedback')
  const sent = await post('/rest/v1/rpc/submit_feedback', { p_content: content }, { 'cf-connecting-ip': content })
  expect(sent.status, '의견 저장').toBe(204)
  const saved = readJson<{ id: string }>(`select id from public.feedback where content = :'content'`, { content })
  expect(saved, '저장된 의견').toHaveLength(1)
  return { kind: 'feedback', id: saved[0].id }
}

async function logInByApi() {
  const email = newEmail('reader')
  expect((await post('/auth/v1/otp', { email, create_user: true })).status, '로그인 코드 요청').toBe(200)
  const token = runSql(
    `select coalesce(nullif(confirmation_token, ''), recovery_token) from auth.users where email = :'email';`,
    { email },
  )
  const verified = await post('/auth/v1/verify', { type: 'email', token_hash: token })
  expect(verified.status, '로그인').toBe(200)
  return ((await verified.json()) as { access_token: string }).access_token
}

function postAuth({ url }: Auth, path: string, body: object) {
  return fetch(`${url}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function requestCode(auth: Auth, email: string) {
  runSql(`update auth.users set confirmation_sent_at = null, recovery_sent_at = null where email = :'email';`, {
    email,
  })
  expect((await postAuth(auth, '/otp', { email, create_user: true })).status, '로그인 코드 요청').toBe(200)
}

async function confirmCode(auth: Auth, email: string) {
  const token = runSql(
    `select coalesce(nullif(confirmation_token, ''), recovery_token) from auth.users where email = :'email';`,
    { email },
  )
  expect((await postAuth(auth, '/verify', { type: 'email', token_hash: token })).status, '로그인').toBe(200)
}

async function logInWithKakao({ url }: Auth, user: KakaoUser) {
  const started = await fetch(`${url}/authorize?provider=kakao`, { redirect: 'manual' })
  const callback = new URL(`${url}/callback`)
  callback.searchParams.set('state', new URL(started.headers.get('location') ?? '').searchParams.get('state') ?? '')
  callback.searchParams.set('code', Buffer.from(JSON.stringify(user)).toString('base64url'))
  const finished = await fetch(callback, { redirect: 'manual' })
  const location = new URL(finished.headers.get('location') ?? '')
  const token = new URLSearchParams(location.hash.slice(1)).get('access_token')
  expect(token, '카카오 로그인').not.toBeNull()
  return token
}

let kakaoIds = Date.now()

function newKakaoId() {
  return kakaoIds++
}

function signupOf(column: 'email' | 'kakao', value: string) {
  const where =
    column === 'email'
      ? `u.email = :'value'`
      : `u.id = (select user_id from auth.identities where provider = 'kakao' and provider_id = :'value')`
  const found = readJson<{ id: string }>(
    `select p.id from public.profiles p join auth.users u on u.id = p.id where p.role = 'pending' and ${where}`,
    { value },
  )
  expect(found, '승인 대기인 회원').toHaveLength(1)
  return { kind: 'signup', id: found[0].id }
}

test('이메일로 가입하면 인증을 마칠 때 한 번만 알린다', async ({ webhook, auth }) => {
  setWebhookUrl(webhook.url)
  const before = sentCount()
  const email = newEmail('signup')
  await requestCode(auth, email)
  expect(sentCount() - before, '코드만 요청').toBe(0)
  await confirmCode(auth, email)
  const notice = signupOf('email', email)
  await expect.poll(() => webhook.received).toEqual(asRequests(notice))

  await requestCode(auth, email)
  await confirmCode(auth, email)
  await logInWithKakao(auth, { id: newKakaoId(), email })
  runSql(`update public.profiles set role = 'editor' where id = :'id';`, { id: notice.id })
  expect(sentCount() - before, '다시 로그인, 카카오 연결, 권한 변경 뒤').toBe(1)
})

test('인증하기 전에 관리자가 승인한 사람은 인증해도 알리지 않는다', async ({ webhook, auth }) => {
  setWebhookUrl(webhook.url)
  const before = sentCount()
  const email = newEmail('approved')
  await requestCode(auth, email)
  makeEditor(email)
  await confirmCode(auth, email)
  expect(sentCount() - before).toBe(0)
})

test('카카오로 가입하면 한 번만 알린다', async ({ webhook, auth }) => {
  setWebhookUrl(webhook.url)
  const before = sentCount()
  const user = { id: newKakaoId(), email: newEmail('kakao') }
  await logInWithKakao(auth, user)
  await expect.poll(() => webhook.received).toEqual(asRequests(signupOf('email', user.email)))
  await logInWithKakao(auth, user)
  expect(sentCount() - before).toBe(1)
})

test('카카오가 이메일을 주지 않아도 알리고 나중에 이메일을 더하면 다시 알리지 않는다', async ({ webhook, auth }) => {
  setWebhookUrl(webhook.url)
  const before = sentCount()
  const id = newKakaoId()
  await logInWithKakao(auth, { id })
  const notice = signupOf('kakao', String(id))
  await expect.poll(() => webhook.received).toEqual(asRequests(notice))

  const token = await logInWithKakao(auth, { id, email: newEmail('later') })
  const email = newEmail('added')
  const added = await fetch(`${auth.url}/user`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ email }),
  })
  expect(added.status, '이메일 추가').toBe(200)
  const change = runSql(`select email_change_token_new from auth.users where id = :'id';`, { id: notice.id })
  const verified = await postAuth(auth, '/verify', { type: 'email_change', token_hash: change })
  expect(verified.status, '추가한 이메일 인증').toBe(200)
  const confirmed = `select id from auth.users where email = :'email' and email_confirmed_at is not null`
  expect(readJson(confirmed, { email }), '이메일이 인증된 회원').toEqual([{ id: notice.id }])
  expect(sentCount() - before).toBe(1)
})

test('생길 때 이미 인증된 계정도 한 번 알린다', async ({ webhook }) => {
  setWebhookUrl(webhook.url)
  const before = sentCount()
  const email = newEmail('confirmed')
  runSql(
    `insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, created_at, updated_at)
      values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', :'email',
        now(), now(), now());`,
    { email },
  )
  await expect.poll(() => webhook.received).toEqual(asRequests(signupOf('email', email)))
  expect(sentCount() - before).toBe(1)
})

test('알림을 켜기 전에 가입한 사람의 로그인은 알리지 않고 코드만 요청한 사람은 처음 인증할 때 알린다', async ({
  webhook,
  auth,
}) => {
  const [member, waiting] = [newEmail('member'), newEmail('waiting')]
  await requestCode(auth, member)
  await confirmCode(auth, member)
  await requestCode(auth, waiting)
  setWebhookUrl(webhook.url)
  const before = sentCount()
  await requestCode(auth, member)
  await confirmCode(auth, member)
  expect(sentCount() - before, '이미 가입한 사람').toBe(0)
  await confirmCode(auth, waiting)
  await expect.poll(() => webhook.received).toEqual(asRequests(signupOf('email', waiting)))
  expect(sentCount() - before).toBe(1)
})

for (const [name, url] of [
  ['주소 없음', null],
  ['연결되지 않는 주소', 'http://127.0.0.1:1/notify'],
  ['주소가 아닌 값', '주소 아님'],
] as const) {
  test(`보내지 못해도 가입은 된다: ${name}`, async ({ auth }) => {
    setWebhookUrl(url)
    const before = sentCount()
    const user = { id: newKakaoId(), email: newEmail('kakao') }
    const email = newEmail('signup')
    await logInWithKakao(auth, user)
    await requestCode(auth, email)
    await confirmCode(auth, email)
    signupOf('email', user.email)
    signupOf('email', email)
    if (url === null) expect(sentCount() - before).toBe(0)
  })
}

test('일반 사용자는 가입 알림 함수를 실행할 권한이 없다', () => {
  const allowed = readJson(
    `select r.rolname from pg_roles r where r.rolname in ('anon', 'authenticated', 'service_role')
      and has_function_privilege(r.oid, 'public.notify_signup()', 'execute')`,
  )
  expect(allowed).toEqual([])
})

test('의견이 저장되면 종류와 id만 한 번 보낸다', async ({ webhook }) => {
  setWebhookUrl(webhook.url)
  const before = sentCount()
  const notice = await sendFeedback()
  runSql(`update public.feedback set status = 'done' where id = :'id';`, { id: notice.id })
  expect(sentCount() - before).toBe(1)
  await expect.poll(() => webhook.received).toEqual(asRequests(notice))
})

test('주소가 없으면 보내지 않고 의견은 저장된다', async () => {
  const before = sentCount()
  await sendFeedback()
  expect(sentCount() - before).toBe(0)
})

for (const [name, url] of [
  ['연결되지 않는 주소', 'http://127.0.0.1:1/notify'],
  ['주소가 아닌 값', '주소 아님'],
]) {
  test(`보내지 못해도 의견은 저장된다: ${name}`, async () => {
    setWebhookUrl(url)
    await sendFeedback()
  })
}

test('일반 사용자는 보내는 함수를 부르거나 주소를 읽지 못한다', async ({ webhook }) => {
  const token = await logInByApi()
  setWebhookUrl(webhook.url)
  const before = sentCount()
  const viewers: Record<string, string>[] = [{}, { authorization: `Bearer ${token}` }]
  for (const headers of viewers) {
    const called = await post('/rest/v1/rpc/notify_webhook', { p_kind: 'feedback', p_id: randomUUID() }, headers)
    expect(await called.json()).toMatchObject({ code: '42501' })
    for (const [schema, table] of [
      ['vault', 'decrypted_secrets'],
      ['net', 'http_request_queue'],
      ['net', '_http_response'],
    ]) {
      const read = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
        headers: { apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '', 'accept-profile': schema, ...headers },
      })
      expect(read.status, `${schema}.${table} 읽기`).toBe(406)
    }
  }
  runSql(`create extension pg_graphql; notify pgrst, 'reload schema';`)
  try {
    for (const headers of viewers) {
      for (const [field, column] of [
        ['httpRequestQueueCollection', 'url'],
        ['http_request_queueCollection', 'url'],
        ['decryptedSecretsCollection', 'decryptedSecret'],
        ['decrypted_secretsCollection', 'decrypted_secret'],
      ]) {
        const query = `{ ${field} { edges { node { ${column} } } } }`
        const answer = await post('/graphql/v1', { query }, headers)
        expect(await answer.json(), `GraphQL로 ${field} 읽기`).toEqual({
          data: null,
          errors: [{ message: `Unknown field "${field}" on type Query` }],
        })
      }
    }
  } finally {
    runSql('drop extension pg_graphql;')
  }
  const published = `select schemaname, tablename from pg_publication_tables where schemaname in ('net', 'vault')`
  expect(readJson(published), 'Realtime이 내보내는 표').toEqual([])
  const direct = runSql(`select count(*) from pg_roles where rolname in ('anon', 'authenticated') and not rolcanlogin;`)
  expect(direct, 'DB에 직접 접속할 수 없는 역할').toBe('2')
  expect(sentCount() - before).toBe(0)
})
