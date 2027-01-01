import type { Page } from '@playwright/test'

import {
  addRoles,
  addWeeks,
  dateHeader,
  expect,
  logInAs,
  PHONE,
  pressTool,
  readJson,
  resetBoards,
  runSql,
  shortDate,
  successToast,
  test,
  waitForReact,
  week,
} from './helpers.ts'

const BOARDS = ['serving', 'volunteer']
const LONG_ROLE = '시험 역할 이름이 아주 길어서 줄을 바꾸는 봉사'

test.beforeEach(() => {
  resetBoards()
  addRoles(20)
  runSql(
    `create table if not exists public.e2e_kept as select * from public.duty_assignments;
    create table if not exists public.e2e_sorts as select id, sort from public.duty_roles;`,
  )
})

test.afterEach(() => {
  runSql(
    `set session_replication_role = replica;
    delete from public.duty_assignments;
    insert into public.duty_assignments select * from public.e2e_kept where role_id in (select id from public.duty_roles);
    update public.duty_roles r set sort = s.sort from public.e2e_sorts s where s.id = r.id;
    drop table public.e2e_kept;
    drop table public.e2e_sorts;`,
  )
  resetBoards()
})

async function openEdit(page: Page, board: string) {
  await logInAs(page, { role: 'admin' })
  await page.goto(`/roster/${board}/edit`)
  await waitForReact(page.getByRole('table'))
}

function saved(board: string) {
  return readJson(
    `select r.name, r.group_name, a.date, a.value, a.person_ids, a.unit_id, a.original_unit_id, a.actual_date, a.out_of_pool
      from public.duty_assignments a join public.duty_roles r on r.id = a.role_id
      where r.board_id = :'board' order by r.sort, a.date`,
    { board },
  )
}

function parts(page: Page) {
  const dialog = page.getByRole('dialog')
  const choices = (name: string) => dialog.getByRole('region', { name }).getByRole('button')
  return {
    dialog,
    candidates: choices('담당자 후보'),
    weeks: choices('다른 주와 맞바꾸기'),
    cells: page.locator('tbody tr').nth(1).locator('td button'),
    undo: successToast(page).getByRole('button', { name: '되돌리기' }),
  }
}

function measure(page: Page) {
  return page.locator('div:has(> table)').evaluate((scroller) => {
    const corner = scroller.querySelector('thead th')!.getBoundingClientRect()
    const heads = [...scroller.querySelectorAll('th[data-date]')].map((head) => head.getBoundingClientRect())
    return {
      tableTop: scroller.getBoundingClientRect().top,
      roleWidth: corner.width,
      headHeight: corner.height,
      wholeDates: heads.filter(({ left, right }) => left >= corner.right - 1 && right <= innerWidth).length,
      cutRoles: [...scroller.querySelectorAll('tbody th')]
        .filter((name) => name.scrollWidth > name.clientWidth)
        .map((name) => name.textContent),
      left: scroller.scrollLeft,
      top: scroller.scrollTop,
      page: scrollY,
    }
  })
}

test.describe('휴대폰 390x844', () => {
  test.use(PHONE)

  for (const board of BOARDS) {
    test(`${board} 편집은 표가 위에서 시작하고, 이름 붙은 공개 전 주와 긴 역할이 있어도 세 주가 보인다`, async ({
      page,
    }) => {
      runSql(`insert into public.duty_roles (board_id, name, group_name, sort) values (:'board', :'name', '추가', 5)`, {
        board,
        name: LONG_ROLE,
      })
      addWeeks([{ date: week(14), status: 'draft', label: '아주 긴 이름의 야외 연합예배', person: '교인 3' }])
      await openEdit(page, board)
      const { tableTop, roleWidth, headHeight, wholeDates, cutRoles } = await measure(page)
      expect(tableTop).toBeLessThanOrEqual(140)
      expect(roleWidth).toBeLessThanOrEqual(120)
      expect(headHeight).toBeLessThanOrEqual(50)
      expect(wholeDates).toBeGreaterThanOrEqual(3)
      expect(cutRoles).toEqual([])
      const date = dateHeader(page, week(14)).getByRole('button')
      expect((await date.boundingBox())?.height).toBeGreaterThanOrEqual(44)
      await date.click()
      await expect(page.getByRole('menu')).toContainText('아주 긴 이름의 야외 연합예배 · 공개 전')
    })

    test(`${board} 칸과 후보를 누르면 저장되고, 되돌리면 사람과 팀 정보까지 돌아온다`, async ({ page }) => {
      await openEdit(page, board)
      const { dialog, candidates, cells, undo } = parts(page)
      const before = saved(board)
      const old = await cells.nth(3).textContent()
      await cells.nth(3).tap()
      await expect(candidates.first()).toBeVisible()
      await expect(dialog.getByLabel('담당', { exact: true })).not.toBeFocused()
      const place = await measure(page)
      await page.waitForTimeout(600)
      const picked = (await candidates.first().textContent()) ?? ''
      await candidates.first().tap()
      await expect(dialog).toHaveCount(0)
      await expect(cells.nth(3)).toHaveText(picked)
      await expect(successToast(page)).toContainText(`${old} → ${picked}`)
      expect(await measure(page)).toEqual(place)

      await page.waitForTimeout(600)
      await undo.tap()
      await expect(cells.nth(3)).toHaveText(old ?? '')
      await expect.poll(() => saved(board)).toEqual(before)
      expect(await measure(page)).toEqual(place)
    })

    test(`${board} 칸과 다른 주를 누르면 맞바뀌고, 한 번에 되돌아온다`, async ({ page }) => {
      await openEdit(page, board)
      const { dialog, weeks, cells, undo } = parts(page)
      const before = saved(board)
      const old = await cells.nth(3).textContent()
      await cells.nth(3).tap()
      await page.waitForTimeout(600)
      const other = weeks.filter({ hasNotText: '더 보기' }).first()
      expect((await other.boundingBox())?.height).toBeGreaterThanOrEqual(44)
      const text = (await other.textContent()) ?? ''
      await other.tap()
      await expect(dialog).toHaveCount(0)
      const name = (await cells.nth(3).textContent()) ?? ''
      expect(text).toContain(name)
      expect(name).not.toBe(old)
      await expect(successToast(page)).toContainText('맞바꿨어요')
      await expect.poll(() => JSON.stringify(saved(board))).not.toBe(JSON.stringify(before))

      await page.waitForTimeout(600)
      await undo.tap()
      await expect(cells.nth(3)).toHaveText(old ?? '')
      await expect.poll(() => saved(board)).toEqual(before)
    })

    test(`${board} 칸을 빠르게 두 번 두드려도 저장되지 않고 창이 열려 있다`, async ({ page }) => {
      await openEdit(page, board)
      const { dialog, cells } = parts(page)
      await cells.nth(2).tap()
      await page.getByRole('button', { name: '닫기' }).tap()
      const before = saved(board)
      for (const cell of [cells.nth(2), page.locator('tbody tr:has(td button)').nth(8).locator('td button').nth(1)]) {
        const box = await cell.boundingBox()
        if (!box) throw new Error('칸이 화면에 없다')
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
        await page.touchscreen.tap(x, y)
        await page.waitForTimeout(150)
        await page.touchscreen.tap(x, y)
        await page.waitForTimeout(800)
        await expect(dialog).toBeVisible()
        expect(saved(board)).toEqual(before)
        await page.getByRole('button', { name: '닫기' }).tap()
        await expect(dialog).toHaveCount(0)
      }
    })

    test(`${board} 역할 순서는 더보기에서 바꾸고 표에는 화살표가 없다`, async ({ page }) => {
      await openEdit(page, board)
      await expect(page.getByRole('table').getByRole('button', { name: /위로|아래로/ })).toHaveCount(0)
      const names = () => page.locator('tbody th button').allTextContents()
      const [first, second, ...rest] = await names()
      await pressTool(page, '역할 순서')
      await page
        .getByRole('button', { name: `${first} 아래로`, exact: true })
        .first()
        .tap()
      await expect.poll(names).toEqual([second, first, ...rest])
      await page.reload()
      await expect.poll(names).toEqual([second, first, ...rest])
    })
  }

  test('팀 후보를 고르면 팀 정보도 저장돼 팀원의 내 것만에 남는다', async ({ page }) => {
    await openEdit(page, 'volunteer')
    const { dialog, candidates, cells } = parts(page)
    await cells.nth(3).tap()
    await page.waitForTimeout(600)
    const team = (await candidates.first().textContent()) ?? ''
    await candidates.first().tap()
    await expect(dialog).toHaveCount(0)
    const [units, date] = [
      readJson<{ unit_id: string }>(`select unit_id from public.unit_names where name = :'team'`, { team }),
      await page.locator('th[data-date]').nth(3).getAttribute('data-date'),
    ]
    await expect
      .poll(() =>
        readJson(
          `select a.unit_id from public.duty_assignments a join public.duty_roles r on r.id = a.role_id
            where r.name = '주일예배 안내' and a.date = :'date'`,
          { date: date ?? '' },
        ),
      )
      .toEqual(units)
  })

  test('이름이 같은 팀과 이름만 있는 후보를 구별해 보여 주고, 고른 쪽의 정보를 저장한다', async ({ page }) => {
    const [{ unit_id, name }] = readJson<{ unit_id: string; name: string }>(
      `select n.unit_id, n.name from public.duty_role_candidates c join public.unit_names n on n.unit_id = c.unit_id
        join public.duty_roles r on r.id = c.role_id where r.name = '주일예배 안내' order by c.position limit 1`,
    )
    runSql(
      `insert into public.duty_role_candidates (role_id, label, position)
        select id, :'name', 999 from public.duty_roles where name = '주일예배 안내';`,
      { name },
    )
    try {
      await openEdit(page, 'volunteer')
      const { dialog, candidates, cells } = parts(page)
      const date = (await page.locator('th[data-date]').nth(3).getAttribute('data-date')) ?? ''
      for (const [hint, unit] of [
        ['팀', unit_id],
        ['이름만', null],
      ]) {
        await cells.nth(3).tap()
        await page.waitForTimeout(600)
        await candidates.filter({ hasText: `${name}(${hint})` }).tap()
        await expect(dialog).toHaveCount(0)
        await expect(cells.nth(3)).toHaveText(name)
        await expect
          .poll(() =>
            readJson(
              `select a.value, a.unit_id from public.duty_assignments a join public.duty_roles r on r.id = a.role_id
                where r.name = '주일예배 안내' and a.date = :'date'`,
              { date },
            ),
          )
          .toEqual([{ value: name, unit_id: unit }])
      }
    } finally {
      runSql(`delete from public.duty_role_candidates where position = 999;`)
    }
  })

  test('그사이 다른 사람이 고친 칸은 되돌리지 않고 알린다', async ({ page }) => {
    await openEdit(page, 'serving')
    const { dialog, weeks, cells, undo } = parts(page)
    await cells.nth(3).tap()
    await page.waitForTimeout(600)
    await weeks.first().tap()
    await expect(dialog).toHaveCount(0)
    const date = await page.locator('th[data-date]').nth(3).getAttribute('data-date')
    runSql(
      `update public.duty_assignments set value = '다른 편집자'
        where date = :'date' and role_id in (select id from public.duty_roles where board_id = 'serving' and sort = 10);`,
      { date: date ?? '' },
    )
    const before = saved('serving')
    await page.waitForTimeout(600)
    await undo.tap()
    await expect(page.getByText('그사이 다른 사람이 고쳐서 되돌리지 않았어요.')).toBeVisible()
    await expect(cells.nth(3)).toHaveText('다른 편집자')
    expect(saved('serving')).toEqual(before)
  })

  test('화면을 연 뒤 다른 사람이 팀 정보만 바꾼 칸은, 저장했다 되돌려도 그 사람이 바꾼 대로 남는다', async ({
    page,
  }) => {
    await openEdit(page, 'volunteer')
    const { dialog, candidates, cells, undo } = parts(page)
    const date = (await page.locator('th[data-date]').nth(3).getAttribute('data-date')) ?? ''
    runSql(
      `update public.duty_assignments set unit_id = null
        where date = :'date' and role_id in (select id from public.duty_roles where name = '주일예배 안내');`,
      { date },
    )
    const before = saved('volunteer')
    await cells.nth(3).tap()
    await page.waitForTimeout(600)
    await candidates.first().tap()
    await expect(dialog).toHaveCount(0)
    await expect.poll(() => saved('volunteer')).not.toEqual(before)
    await page.waitForTimeout(600)
    await undo.tap()
    await expect.poll(() => saved('volunteer')).toEqual(before)
  })

  test('화면을 연 뒤 다른 사람이 먼저 고친 칸은, 되돌리면 그 담당자로 돌아가고 그렇게 알린다', async ({ page }) => {
    await openEdit(page, 'serving')
    const { dialog, candidates, cells, undo } = parts(page)
    runSql(
      `update public.duty_assignments set value = '다른 편집자'
        where date = :'date' and role_id in (select id from public.duty_roles where board_id = 'serving' and sort = 10);`,
      { date: (await page.locator('th[data-date]').nth(3).getAttribute('data-date')) ?? '' },
    )
    const before = saved('serving')
    await cells.nth(3).tap()
    await page.waitForTimeout(600)
    await candidates.first().tap()
    await expect(dialog).toHaveCount(0)
    await page.waitForTimeout(600)
    await undo.tap()
    await expect(page.getByText('다른 사람이 먼저 고쳐 둔 담당자로 되돌렸어요.')).toBeVisible()
    await expect(cells.nth(3)).toHaveText('다른 편집자')
    expect(saved('serving')).toEqual(before)
  })

  test('따로 정한 날짜가 있는 칸을 비웠다 되돌리면 그 날짜까지 돌아온다', async ({ page }) => {
    runSql(
      `update public.duty_assignments set actual_date = date + 1
        where date = :'date' and role_id in (select id from public.duty_roles where board_id = 'serving' and sort = 10);`,
      { date: week(4) },
    )
    await openEdit(page, 'serving')
    const before = saved('serving')
    const index = await page
      .locator('th[data-date]')
      .evaluateAll((heads, date) => heads.findIndex((head) => head.getAttribute('data-date') === date), week(4))
    const { dialog, cells, undo } = parts(page)
    await cells.nth(index).tap()
    await page.waitForTimeout(600)
    await dialog.getByRole('button', { name: '칸 비우기' }).tap()
    await expect(cells.nth(index)).toHaveText('')
    await page.waitForTimeout(600)
    await undo.tap()
    await expect.poll(() => saved('serving')).toEqual(before)
  })

  test('저장 함수가 아직 없으면 저장은 되고, 되돌리면 데이터는 그대로이고 실패 안내만 나온다', async ({ page }) => {
    await page.route('**/rpc/save_assignments', (route) =>
      route.fulfill({ status: 404, json: { code: 'PGRST202', message: 'Could not find the function' } }),
    )
    await openEdit(page, 'serving')
    const before = saved('serving')
    const { dialog, candidates, cells, undo } = parts(page)
    await cells.nth(3).tap()
    await page.waitForTimeout(600)
    await candidates.first().tap()
    await expect(dialog).toHaveCount(0)
    const changed = saved('serving')
    expect(changed).not.toEqual(before)
    await page.waitForTimeout(600)
    await undo.tap()
    await expect(page.getByText('되돌리지 못했어요.')).toBeVisible()
    expect(saved('serving')).toEqual(changed)
  })

  test('키보드로 저장하면 바로 되돌릴 수 있고, 되돌린 뒤 그 칸으로 돌아온다', async ({ page }) => {
    await openEdit(page, 'volunteer')
    const { dialog, candidates, cells, undo } = parts(page)
    const old = await cells.nth(1).textContent()
    await cells.nth(1).focus()
    await page.keyboard.press('Enter')
    await expect(dialog).toBeVisible()
    const place = await measure(page)
    await page.keyboard.press('Tab')
    await expect(candidates.first()).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(undo).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(cells.nth(1)).toHaveText(old ?? '')
    await expect(cells.nth(1)).toBeFocused()
    expect(await measure(page)).toEqual(place)
  })

  test('후보 변경 알림이 떠도 표가 위에서 시작하고, 알림은 그 자리에서 펼친다', async ({ page }) => {
    runSql(
      `insert into public.generation_runs
        (board_id, range_from, range_to, roster, calendar, carry_in, seed, engine_version, result, warnings, applied_change_set)
        values ('serving', :'date', :'date', '{}', '{}', '{}', 'e2e', 'e2e', '{}',
          jsonb_build_object('issues', jsonb_build_array(jsonb_build_object('date', :'date'))), gen_random_uuid());`,
      { date: week(14) },
    )
    addWeeks([{ date: week(14), status: 'draft', person: '교인 3' }])
    try {
      await openEdit(page, 'serving')
      const notice = page.getByRole('button', { name: /검사에 걸린 칸 1개/ })
      await expect(notice).toBeVisible()
      expect((await measure(page)).tableTop).toBeLessThanOrEqual(140)
      await notice.tap()
      await expect(page.getByText('확인하고 공개해 주세요')).toBeVisible()
    } finally {
      runSql(`delete from public.generation_runs where seed = 'e2e';`)
    }
  })

  test('빈칸을 채웠다 되돌리면 다시 비고, 맞바꿀 주에 날짜가 보인다', async ({ page }) => {
    addWeeks([{ date: week(14), status: 'draft' }])
    await openEdit(page, 'serving')
    const { dialog, candidates, weeks, undo } = parts(page)
    const column = await page
      .locator('th[data-date]')
      .evaluateAll((heads, date) => heads.findIndex((head) => head.getAttribute('data-date') === date), week(14))
    const cell = page.locator('tbody tr').nth(1).locator('td button').nth(column)
    await cell.tap()
    await page.waitForTimeout(600)
    await page.getByRole('button', { name: '다른 주 더 보기' }).tap()
    await expect(weeks.filter({ hasText: shortDate(week(8)) }).first()).toBeVisible()
    await candidates.first().tap()
    await expect(dialog).toHaveCount(0)
    await expect(cell).not.toHaveText('')
    await page.waitForTimeout(600)
    await undo.tap()
    await expect(cell).toHaveText('')
  })
})

test.describe('200% 확대 195x422', () => {
  test.use({ viewport: { width: 195, height: 422 } })

  for (const board of BOARDS) {
    test(`${board} 제목과 단추가 겹치지 않고 칸 창이 잘리지 않는다`, async ({ page }) => {
      await openEdit(page, board)
      const overlaps = await page.locator('main header').evaluate((header) => {
        const boxes = [...header.querySelectorAll('h1, button')]
          .map((element) => element.getBoundingClientRect())
          .filter(({ width }) => width > 0)
        return boxes.some((a, i) =>
          boxes.some(
            (b, j) =>
              i < j && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1,
          ),
        )
      })
      expect(overlaps, '제목과 단추가 겹침').toBe(false)
      const { dialog, cells } = parts(page)
      await cells.first().tap()
      await page.waitForTimeout(700)
      const sideways = await dialog.evaluate((sheet) => sheet.scrollWidth - sheet.clientWidth)
      expect(sideways, '옆으로 잘린 폭').toBeLessThanOrEqual(0)
      const box = await dialog.boundingBox()
      expect(box?.y).toBeGreaterThanOrEqual(0)
      await dialog.getByRole('button', { name: '칸 비우기' }).scrollIntoViewIfNeeded()
      await expect(dialog.getByRole('button', { name: '칸 비우기' })).toBeInViewport({ ratio: 1 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    })
  }
})
