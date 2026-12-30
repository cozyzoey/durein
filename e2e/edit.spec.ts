import { expect, logIn, makeEditor, test, waitForReact } from './helpers.ts'

test('편집자가 섬김표 칸의 담당을 저장하면 새로고침해도 남는다', async ({ page }) => {
  const email = 'editor@example.com'
  const newValue = '새 담당자'
  const seededValue = /^교인 \d+$/
  await logIn(page, email)
  makeEditor(email)

  await page.goto('/roster/serving/edit')
  const row = page
    .getByRole('row')
    .filter({ has: page.getByRole('button', { name: '사회', exact: true }) })
    .first()
  const cells = row.getByRole('cell')
  await expect(cells.filter({ hasText: seededValue }).first()).toBeVisible()
  await expect(row).not.toContainText(newValue)
  const index = (await cells.allTextContents()).findIndex((text) => seededValue.test(text))
  const cell = cells.nth(index).getByRole('button')

  await waitForReact(cell)
  await cell.click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('담당', { exact: true }).fill(newValue)
  await dialog.getByRole('button', { name: '저장', exact: true }).click()
  await expect(page.getByText('저장했어요.')).toBeVisible()

  await page.reload()
  await expect(cell).toHaveText(newValue)
})

test('단추, 표의 칸, 메뉴 항목 위에서 커서가 손가락 모양이다', async ({ page }) => {
  const email = 'cursor@example.com'
  await logIn(page, email)
  makeEditor(email)

  await page.goto('/roster/serving/edit')
  await expect(page.getByRole('cell').getByRole('button').first()).toHaveCSS('cursor', 'pointer')
  const menuButton = page.getByRole('columnheader').locator('[aria-haspopup=menu]').first()
  await expect(menuButton).toHaveCSS('cursor', 'pointer')
  await waitForReact(menuButton)
  await menuButton.click()
  await expect(page.getByRole('menuitem').first()).toHaveCSS('cursor', 'pointer')
})
