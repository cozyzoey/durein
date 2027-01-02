import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

import { DB_CONTAINER, expect, newEmail, readJson, runSql, SUPABASE_URL, test as base } from './helpers.ts'

type Notice = { kind: string; id: string }
type Webhook = { url: string; received: unknown[] }

function hostFromDb() {
  if (process.platform !== 'linux') return 'host.docker.internal'
  const gateway = '{{range .NetworkSettings.Networks}}{{.Gateway}}{{end}}'
  return execFileSync('docker', ['inspect', '-f', gateway, DB_CONTAINER], { encoding: 'utf8' }).trim()
}

const test = base.extend<{ webhook: Webhook }>({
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

async function requestCode(email: string) {
  await expect(async () => {
    expect((await post('/auth/v1/otp', { email, create_user: true })).status, '로그인 코드 요청').toBe(200)
  }).toPass({ timeout: 10_000, intervals: [1_100] })
}

async function verifyCode(email: string) {
  const token = runSql(
    `select coalesce(nullif(confirmation_token, ''), recovery_token) from auth.users where email = :'email';`,
    { email },
  )
  const verified = await post('/auth/v1/verify', { type: 'email', token_hash: token })
  expect(verified.status, '메일 인증').toBe(200)
  const { access_token, user } = (await verified.json()) as { access_token: string; user: { id: string } }
  return { token: access_token, id: user.id }
}

async function signUp() {
  const email = newEmail('signup')
  await requestCode(email)
  return { email, ...(await verifyCode(email)) }
}

function setRole(id: string, role: string) {
  runSql(`update public.profiles set role = :'role' where id = :'id';`, { id, role })
}

test('의견이 저장되면 종류와 id만 한 번 보낸다', async ({ webhook }) => {
  setWebhookUrl(webhook.url)
  const before = sentCount()
  const notice = await sendFeedback()
  runSql(`update public.feedback set status = 'done' where id = :'id';`, { id: notice.id })
  expect(sentCount() - before).toBe(1)
  await expect.poll(() => webhook.received).toEqual(asRequests(notice))
})

test('가입은 메일 인증을 처음 마쳤을 때만 한 번 보낸다', async ({ webhook }) => {
  setWebhookUrl(webhook.url)
  const before = sentCount()
  const email = newEmail('signup')
  await requestCode(email)
  await requestCode(email)
  expect(sentCount() - before, '코드만 요청했을 때').toBe(0)

  const { id } = await verifyCode(email)
  expect(sentCount() - before, '인증했을 때').toBe(1)

  for (const role of ['pending', 'editor', 'pending']) {
    setRole(id, role)
    await requestCode(email)
    await verifyCode(email)
  }
  expect(sentCount() - before, '권한을 바꾸고 다시 로그인했을 때').toBe(1)
  await expect.poll(() => webhook.received).toEqual(asRequests({ kind: 'signup', id }))
})

test('이메일 확인을 켠 서버의 가입도 인증했을 때 한 번 보내고, 먼저 승인한 사람은 보내지 않는다', async ({
  webhook,
}) => {
  setWebhookUrl(webhook.url)
  const before = sentCount()
  const ids = ['waiting', 'approved'].map((name) =>
    runSql(
      `insert into auth.users (instance_id, id, aud, role, email, confirmation_token, created_at, updated_at)
        values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', :'email',
          gen_random_uuid(), now(), now())
        returning id;`,
      { email: newEmail(name) },
    ),
  )
  setRole(ids[1], 'editor')
  expect(sentCount() - before, '인증하기 전').toBe(0)
  for (const id of ids) {
    runSql(`update auth.users set email_confirmed_at = now(), confirmation_token = '' where id = :'id';`, { id })
  }
  setRole(ids[1], 'pending')
  expect(sentCount() - before).toBe(1)
  await expect.poll(() => webhook.received).toEqual(asRequests({ kind: 'signup', id: ids[0] }))
})

test('알림을 넣기 전에 코드만 요청한 사람은 처음 인증할 때 보내고, 로그인한 적이 있는 사람은 보내지 않는다', async ({
  webhook,
}) => {
  const migration = readFileSync('supabase/migrations/20270102110000_notify_webhook.sql', 'utf8')
  const backfill = migration.match(/^update public\.profiles p set email_verified_at[^;]+;/m)?.[0] ?? ''
  expect(backfill, '기존 계정을 채우는 SQL').not.toBe('')
  const waiting = newEmail('waiting')
  await requestCode(waiting)
  await requestCode(waiting)

  const members = ['stayed', 'asked', 'left', 'left-asked'].map(newEmail)
  const [, asked, left, leftAsked] = members
  for (const email of members) {
    await requestCode(email)
    const { token } = await verifyCode(email)
    if (email === left || email === leftAsked) {
      const out = await post('/auth/v1/logout?scope=local', {}, { authorization: `Bearer ${token}` })
      expect(out.status, '로그아웃').toBe(204)
    }
    if (email === asked || email === leftAsked) await requestCode(email)
  }
  for (const email of [waiting, ...members]) {
    runSql(
      `update public.profiles set email_verified_at = null where id = (select id from auth.users where email = :'email');`,
      { email },
    )
  }
  runSql(backfill)

  setWebhookUrl(webhook.url)
  const before = sentCount()
  for (const email of members) {
    await requestCode(email)
    await verifyCode(email)
  }
  expect(sentCount() - before, '로그인한 적이 있는 사람').toBe(0)
  const { id } = await verifyCode(waiting)
  expect(sentCount() - before).toBe(1)
  await expect.poll(() => webhook.received).toEqual(asRequests({ kind: 'signup', id }))
})

test('주소가 없으면 보내지 않고 의견과 가입은 저장된다', async () => {
  const before = sentCount()
  await sendFeedback()
  await signUp()
  expect(sentCount() - before).toBe(0)
})

for (const [name, url] of [
  ['연결되지 않는 주소', 'http://127.0.0.1:1/notify'],
  ['주소가 아닌 값', '주소 아님'],
]) {
  test(`보내지 못해도 의견과 가입은 저장된다: ${name}`, async () => {
    setWebhookUrl(url)
    await sendFeedback()
    await signUp()
  })
}

test('일반 사용자는 보내는 함수를 부르거나 주소를 읽지 못한다', async ({ webhook }) => {
  const { token, id } = await signUp()
  setWebhookUrl(webhook.url)
  const before = sentCount()
  const viewers: Record<string, string>[] = [{}, { authorization: `Bearer ${token}` }]
  for (const headers of viewers) {
    const called = await post('/rest/v1/rpc/notify_webhook', { p_kind: 'signup', p_id: id }, headers)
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
        ['decryptedSecretsCollection', 'decryptedSecret'],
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
