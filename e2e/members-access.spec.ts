import { expect, logInAs, test } from './helpers.ts'

test('관리자는 계정 목록에서 자기 권한을 바꿀 수 없다', async ({ page }) => {
  const email = await logInAs(page, { role: 'admin' })
  await page.goto('/settings/members')
  const row = page.getByRole('listitem').filter({ hasText: email })
  await expect(row.getByText('관리자 · 내 계정')).toBeVisible()
  await expect(row.getByRole('radio')).toHaveCount(0)
  await expect(row.getByRole('button', { name: /승인|올리기/ })).toHaveCount(0)
})

test('편집자가 계정과 권한 주소를 열면 계정 목록을 보지 못한다', async ({ page }) => {
  const email = await logInAs(page, { role: 'editor' })
  await page.goto('/settings/members')
  await expect(page).not.toHaveURL(/\/settings/)
  await expect(page.getByRole('main')).toBeVisible()
  await expect(page.getByRole('heading', { name: '계정과 권한' })).toHaveCount(0)
  await expect(page.getByText(email)).toHaveCount(0)
})
