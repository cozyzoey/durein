import { expect, logInAs, test } from './helpers.ts'

test('관리자는 계정 목록에서 자기 권한을 바꿀 수 없다', async ({ page }) => {
  const email = await logInAs(page, { role: 'admin' })
  await page.goto('/settings/members')
  const row = page.getByRole('listitem').filter({ hasText: email })
  await expect(row.getByText('관리자 · 내 계정')).toBeVisible()
  await expect(row.getByRole('radio')).toHaveCount(0)
  await expect(row.getByRole('button', { name: /승인|올리기|거절/ })).toHaveCount(0)
})

test('편집자가 계정과 권한 주소를 열면 계정 목록을 보지 못한다', async ({ page }) => {
  const email = await logInAs(page, { role: 'editor' })
  await page.goto('/settings/members')
  await expect(page).not.toHaveURL(/\/settings/)
  await expect(page.getByRole('main')).toBeVisible()
  await expect(page.getByRole('heading', { name: '계정과 권한' })).toHaveCount(0)
  await expect(page.getByText(email)).toHaveCount(0)
})

test('200% 확대 195x422에서 하단 메뉴 아이콘이 모두 온전히 보이고 눌린다', async ({ page }) => {
  await page.setViewportSize({ width: 195, height: 422 })
  await logInAs(page, { role: 'admin' })
  await page.goto('/more')
  const links = page.getByRole('navigation').last().getByRole('link')
  await expect(links).toHaveCount(4)
  for (const link of await links.all()) {
    await expect(link).toBeInViewport({ ratio: 1 })
    await expect(link.locator('svg')).toBeInViewport({ ratio: 1 })
    expect((await link.boundingBox())?.width, '누르는 곳의 너비').toBeGreaterThanOrEqual(44)
  }
  for (const [name, url] of [
    ['주보', /\/(b|bulletins)(\/|$)/],
    ['전체', /\/more$/],
  ] as const) {
    await links.and(page.getByRole('link', { name, exact: true })).tap()
    await expect(page).toHaveURL(url)
  }
})
