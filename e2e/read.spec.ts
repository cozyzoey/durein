import { once } from 'node:events'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

import { expect, SUPABASE_URL, test, waitForReact } from './helpers.ts'

test('비로그인으로 첫 화면을 열면 섬김표를 읽는다', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL('/roster/broken-on-purpose')
  await expect(
    page
      .getByRole('table')
      .getByText(/^교인 \d+$/)
      .first(),
  ).toBeVisible()
})

test('비로그인으로 섬김표 편집을 열면 로그인으로 보낸다', async ({ page }) => {
  await page.goto('/roster/serving/edit')
  await expect(page).toHaveURL(
    (url) => url.pathname === '/login' && url.searchParams.get('next') === '/roster/serving/edit',
  )
  await expect(page.getByRole('button', { name: '로그인 메일 받기' })).toBeVisible()
})

test('비로그인으로 미공개 봉사표를 열면 섬김표로 보낸다', async ({ page }) => {
  await page.goto('/roster/volunteer')
  await expect(page).toHaveURL('/roster/serving')
})

test('환경 파일의 값이 서버와 브라우저 코드에 들어가지 않는다', async ({ page, request }) => {
  const cron = await request.get('/api/cron/roster', { headers: { authorization: 'Bearer e2e-blocked' } })
  expect(cron.status()).toBe(401)

  const bodies: Promise<string>[] = []
  page.on('response', (response) => {
    if (response.ok() && ['document', 'script'].includes(response.request().resourceType())) {
      bodies.push(response.text())
    }
  })
  await page.goto('/login')
  await waitForReact(page.getByRole('button', { name: '로그인 메일 받기' }))
  const code = (await Promise.all(bodies)).join('\n')
  expect(code.includes(SUPABASE_URL), 'E2E 전용 주소가 브라우저 코드에 있다').toBe(true)
  expect(code.includes('e2e-blocked'), '환경 파일의 가짜 값이 브라우저 코드에 있다').toBe(false)
})

test('허용하지 않은 주소로 가는 요청은 보내기 전에 막는다', async ({ page, outsideRequests }) => {
  const received: string[] = []
  const server = createServer((request, response) => {
    received.push(`http ${request.url}`)
    response.setHeader('Access-Control-Allow-Origin', '*').end('ok')
  })
  server.on('upgrade', (request, socket) => {
    received.push(`ws ${request.url}`)
    socket.destroy()
  })
  await once(server.listen(0, '127.0.0.1'), 'listening')
  const host = `127.0.0.1:${(server.address() as AddressInfo).port}`

  try {
    await page.goto('/login')
    const result = await page.evaluate(async (target) => {
      const http = await fetch(`http://${target}/http`).then(
        () => '응답함',
        () => '막힘',
      )
      await new Promise((resolve) => {
        new WebSocket(`ws://${target}/ws`).addEventListener('close', resolve)
      })
      return http
    }, host)
    expect(result).toBe('막힘')
    expect(received).toEqual([])
    expect(outsideRequests).toEqual([`http://${host}/http`, `ws://${host}/ws`])
    outsideRequests.length = 0
  } finally {
    server.close()
  }
})
