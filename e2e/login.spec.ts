import { expect, logIn, makeEditor, readAccessToken, readLinkedPerson, SUPABASE_URL, test } from './helpers.ts'

async function callSetAssignments(token: string) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/set_assignments`, {
    method: 'POST',
    headers: {
      apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ p_items: [] }),
  })
  return { status: response.status, body: (await response.json()) as unknown }
}

test('메일 코드로 처음 로그인하면 승인 대기 상태이고 편집 화면을 열 수 없다', async ({ page }) => {
  await logIn(page, 'pending@example.com')
  await expect(page.getByText('관리자가 승인하면 섬김표를 고칠 수 있어요.')).toBeVisible()

  await page.goto('/roster/serving/edit')
  await expect(page).toHaveURL('/me')

  await page.goto('/roster/volunteer/edit')
  await expect(page).toHaveURL('/roster/serving')
})

test('set_assignments 직접 호출은 편집자가 되기 전에는 거부되고 된 뒤에는 성공한다', async ({ page }) => {
  const email = 'direct-call@example.com'
  await logIn(page, email)
  const token = await readAccessToken(page)

  expect(await callSetAssignments(token)).toMatchObject({
    status: 403,
    body: { code: '42501', message: 'forbidden' },
  })

  makeEditor(email)
  expect(await callSetAssignments(token)).toEqual({ status: 200, body: expect.stringMatching(/^[0-9a-f-]{36}$/) })
})

test('처음 로그인할 때 적은 이름이 명단에 하나뿐이면 그 교인과 연결된다', async ({ page, browser }) => {
  await logIn(page, 'member@example.com', '교인30')
  expect(readLinkedPerson('member@example.com')).toBe('교인 30')
  await expect(page.getByLabel('표시 이름')).toHaveValue('교인30')

  await page.goto('/welcome?next=/me')
  await expect(page).toHaveURL('/me')
  await page.goto('/login')
  await expect(page.getByRole('button', { name: '로그인 메일 받기' })).toContainText('최근 로그인')

  const other = await browser.newContext()
  await logIn(await other.newPage(), 'member-again@example.com', '교인 30')
  expect(readLinkedPerson('member-again@example.com')).toBe('')
  await other.close()

  const stranger = await browser.newContext()
  await logIn(await stranger.newPage(), 'stranger@example.com', '없는 이름')
  expect(readLinkedPerson('stranger@example.com')).toBe('')
  await stranger.close()
})
