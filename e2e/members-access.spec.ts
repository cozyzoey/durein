import { expect, logInAs, test, waitForReact } from './helpers.ts'

test('관리자는 계정 목록에서 자기 권한을 바꿀 수 없다', async ({ page }) => {
  const email = await logInAs(page, { role: 'admin' })
  await page.goto('/settings/members')
  const row = page.getByRole('listitem').filter({ hasText: email })
  await waitForReact(row.getByLabel('권한', { exact: true }))
  await expect(row.getByLabel('권한', { exact: true })).toBeDisabled()
  await expect(row.getByLabel('권한', { exact: true })).toHaveValue('admin')
  await expect(row.getByRole('button', { name: '바꾸기', exact: true })).toBeDisabled()
})

test('편집자가 계정과 권한 주소를 열면 계정 목록을 보지 못한다', async ({ page }) => {
  const email = await logInAs(page, { role: 'editor' })
  await page.goto('/settings/members')
  await expect(page).not.toHaveURL(/\/settings/)
  await expect(page.getByRole('main')).toBeVisible()
  await expect(page.getByLabel('권한', { exact: true })).toHaveCount(0)
  await expect(page.getByText(email)).toHaveCount(0)
})
