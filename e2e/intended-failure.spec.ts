import { expect, test } from './helpers.ts'

test('일부러 실패시켜 PR 표시와 trace 보관을 확인한다', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByText('없는 문구')).toBeVisible()
})
