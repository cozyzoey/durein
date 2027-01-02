import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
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
