import {
  addWeeks,
  DESKTOP,
  expect,
  firstRoleCell,
  logIn,
  makeEditor,
  myDates,
  newEmail,
  readJson,
  resetBoards,
  shownDates,
  showOnlyMine,
  test,
  waitForReact,
  week,
} from './helpers.ts'

test.beforeEach(resetBoards)
test.afterEach(resetBoards)

test('로그인하지 않고 이름을 적으면 내 것만에 그 사람의 주만 나온다', async ({ page }) => {
  await page.goto('/roster/serving')
  await showOnlyMine(page, '교인 7')
  await expect.poll(() => shownDates(page)).toEqual(myDates('serving', '교인 7'))
})

test.describe('컴퓨터 1440x900', () => {
  test.use(DESKTOP)

  test('직분까지 저장한 표시 이름은 내 정보, 옆 메뉴, 변경 이력에 그대로 남는다', async ({ page }) => {
    const name = '교인 7 집사'
    const email = newEmail('titled')
    const date = week(14)
    addWeeks([{ date, status: 'published', person: '교인 3' }])
    await logIn(page, email)
    makeEditor(email)
    await page.reload()
    const input = page.getByLabel('표시 이름')
    await waitForReact(input)
    await input.fill(name)
    await page.getByRole('main').getByRole('button', { name: '저장', exact: true }).click()
    await expect(page.getByText('저장했어요.')).toBeVisible()

    await page.goto('/roster/serving/edit')
    await waitForReact(page.getByRole('table'))
    await (await firstRoleCell(page, date)).getByRole('button').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('담당', { exact: true }).fill('이력 확인')
    await dialog.getByRole('button', { name: '저장', exact: true }).click()
    await expect(await firstRoleCell(page, date)).toHaveText('이력 확인')
    await expect(dialog).toHaveCount(0)

    await page.getByRole('button', { name: '변경 이력', exact: true }).click()
    const change = page.getByRole('dialog').getByRole('listitem').filter({ hasText: '이력 확인' })
    await expect(change).toContainText(`${name} ·`)

    await page.goto('/me')
    await expect(page.getByLabel('표시 이름')).toHaveValue(name)
    await expect(page.getByRole('complementary').getByText(name, { exact: true })).toBeVisible()
    expect(
      readJson(
        `select p.display_name, (
          select changed_by_name from public.assignment_changes where new_value = '이력 확인' order by id desc limit 1
        ) from public.profiles p join auth.users u on u.id = p.id where u.email = :'email'`,
        { email },
      ),
    ).toEqual([{ display_name: name, changed_by_name: name }])
  })
})
