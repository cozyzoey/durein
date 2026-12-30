import type { Page } from '@playwright/test'

import {
  DESKTOP,
  errorToast,
  expect,
  expectEasyToTap,
  expectFocusAboveMenu,
  logInAs,
  PHONE,
  readJson,
  runSql,
  SIZES,
  successToast,
  test,
} from './helpers.ts'

let names = 0

function newName(word: string) {
  return `${word}${Date.now() % 1e6}${names++}`
}

function addPerson(units: string[] = []) {
  const name = newName('지음')
  runSql(`insert into public.people (name) values (:'name');`, { name })
  for (const unit of units) {
    runSql(
      `insert into public.unit_members (unit_id, person_id)
        select n.unit_id, p.id from public.unit_names n cross join public.people p
        where n.name = :'unit' and p.name = :'name';`,
      { unit, name },
    )
  }
  return name
}

function savedUnits(name: string) {
  return readJson<{ unit: string; leader: boolean }>(
    `select n.name as unit, m.is_leader as leader from public.unit_members m
      join public.people p on p.id = m.person_id
      join public.unit_names n on n.unit_id = m.unit_id
      where p.name = :'name' order by n.name`,
    { name },
  )
}

function savedDuties(name: string) {
  return readJson<{ role: string }>(
    `select r.group_name || ' ' || r.name as role from public.duty_role_candidates c
      join public.people p on p.id = c.person_id
      join public.duty_roles r on r.id = c.role_id
      where p.name = :'name' and (c.valid_to is null or c.valid_to >= (now() at time zone 'Asia/Seoul')::date)`,
    { name },
  ).map(({ role }) => role)
}

function rowOf(page: Page, name: string) {
  const row = page.getByRole('row').filter({ has: page.getByRole('textbox', { name: `${name} 이름`, exact: true }) })
  return {
    row,
    state: row.getByRole('status'),
    button: (label: string | RegExp) => row.getByRole('button', { name: label }),
  }
}

async function open(page: Page, path: string) {
  await logInAs(page, { role: 'editor' })
  await page.goto(path)
  await expect(page.getByRole('button', { name: /^(사람 추가|만들기)$/ })).toBeEnabled()
}

async function undo(page: Page) {
  await successToast(page)
    .and(page.locator('[data-removed="false"]'))
    .getByRole('button', { name: '되돌리기', exact: true })
    .click()
}

for (const { name: size, use } of SIZES) {
  test.describe(size, () => {
    test.use(use)

    test('사람을 추가하면 맨 위에 보이고, 같은 이름은 한 번 더 눌러야 추가된다', async ({ page }) => {
      await open(page, '/people')
      const name = newName('새봄')
      const count = () => Number(runSql(`select count(*) from public.people where name = :'name';`, { name }))
      await page.getByRole('button', { name: '사람 추가', exact: true }).click()
      const input = page.getByRole('textbox', { name: '새로 올 사람 이름' })
      await input.fill(name)
      await page.getByRole('combobox', { name: '새로 올 사람 직분' }).selectOption('집사')
      await page.getByRole('button', { name: '추가', exact: true }).click()
      const { row } = rowOf(page, name)
      await expect(row).toBeInViewport()
      await expect(row.getByRole('combobox', { name: `${name} 직분` })).toHaveValue('집사')
      expect(count()).toBe(1)

      await expect(input).toHaveValue('')
      await input.fill(name)
      await input.press('Enter')
      await expect(page.getByRole('alert').filter({ hasText: `${name} 님이 이미 있어요` })).toBeVisible()
      expect(count()).toBe(1)
      await page.getByRole('button', { name: '한 번 더 추가', exact: true }).click()
      await expect.poll(count).toBe(2)
    })

    test('소속을 하나 빼도 다른 소속은 남고, 되돌리면 팀장까지 돌아온다', async ({ page }) => {
      const name = addPerson(['예시 1팀', '예시 2팀'])
      await open(page, `/people?q=${name}`)
      const { button, state } = rowOf(page, name)
      await button(`${name} 역할 더하기`).click()
      await page.getByRole('menuitem', { name: '예시 1팀 팀장', exact: true }).click()
      await expect(state).toHaveText('역할 저장됨')
      const both = [
        { unit: '예시 1팀', leader: true },
        { unit: '예시 2팀', leader: false },
      ]
      expect(savedUnits(name)).toEqual(both)

      await expectEasyToTap(button(`${name} 예시 1팀 소속 빼기`))
      await button(`${name} 예시 1팀 소속 빼기`).click()
      await expect(state).toHaveText('소속 저장됨')
      expect(savedUnits(name)).toEqual([both[1]])
      await undo(page)
      await expect(button(`${name} 예시 1팀 팀장 역할 빼기`)).toBeVisible()
      expect(savedUnits(name)).toEqual(both)
    })

    test('섬김 역할을 주고 빼고 되돌린 값이 새로고침해도 그대로다', async ({ page }) => {
      const name = addPerson()
      await open(page, `/people?q=${name}`)
      const { button, state } = rowOf(page, name)
      await button(`${name} 역할 더하기`).click()
      await page.getByRole('group').filter({ hasText: '금요심야' }).getByRole('menuitem', { name: '기도인도' }).click()
      const chip = button(`${name} 금요심야 기도인도 역할 빼기`)
      await expect(chip).toBeVisible()
      expect(savedDuties(name)).toEqual(['금요심야 기도인도'])
      await chip.click()
      await expect(chip).toHaveCount(0)
      expect(savedDuties(name)).toEqual([])
      await undo(page)
      await expect(chip).toBeVisible()
      await expect(state).toHaveText('역할 저장됨')
      await page.reload()
      await expect(chip).toBeEnabled()
      expect(savedDuties(name)).toEqual(['금요심야 기도인도'])
    })

    test('팀을 만들고 구성원을 연달아 넣고, 빼기를 두 번 눌러도 한 명만 빠진다', async ({ page }) => {
      const team = newName('시험조')
      const people = [addPerson(), addPerson(), addPerson()]
      await open(page, '/people/units')
      await page.getByRole('textbox', { name: '새 팀·부서 이름' }).fill(team)
      await page.getByRole('button', { name: '만들기', exact: true }).click()
      const { row, button } = rowOf(page, team)
      await expect(row).toBeInViewport()
      await button(`${team} 구성원 추가`).click()
      for (const person of people) {
        await row.getByRole('textbox', { name: `${team}에 넣을 사람 찾기` }).fill(person)
        await button(person).last().click()
        await expect(button(`${team}에서 ${person} 빼기`)).toBeVisible()
      }
      const first = button(`${team}에서 ${people[0]} 빼기`)
      await expectEasyToTap(first)
      await first.click({ trial: true })
      const box = (await first.boundingBox())!
      await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, { delay: 60 })
      await expect(first).toHaveCount(0)
      await expect(row.getByRole('status')).toHaveText('구성원 저장됨')
      expect(people.map((person) => savedUnits(person).length)).toEqual([0, 1, 1])

      await button(`${team} 팀장 정하기`).click()
      await page.getByRole('menuitem', { name: people[1], exact: true }).click()
      await expect(button(`${team} 팀장에서 ${people[1]} 빼기`)).toBeVisible()
      await page.reload()
      await expect(button(`${team} 팀장에서 ${people[1]} 빼기`)).toBeEnabled()
      expect(savedUnits(people[1])).toEqual([{ unit: team, leader: true }])
    })

    test('구성원이 칸의 폭을 다 채운 뒤 다음 줄로 넘어간다', async ({ page }) => {
      const team = newName('넓은조')
      runSql(
        `with made as (insert into public.units (kind) values ('team') returning id),
          named as (insert into public.unit_names (unit_id, name) select id, :'team' from made),
          joined as (insert into public.people (name) select :'team' || n from generate_series(10, 21) n returning id)
          insert into public.unit_members (unit_id, person_id) select made.id, joined.id from made cross join joined;`,
        { team },
      )
      await open(page, '/people/units')
      const list = rowOf(page, team).row.getByRole('list', { name: `${team} 구성원` })
      const { spare, over } = await list.evaluate((element) => {
        const chips = [...element.children].map((chip) => chip.getBoundingClientRect())
        const firstLine = chips.filter((chip) => chip.top === chips[0].top)
        const cell = element.closest('td')!.getBoundingClientRect()
        const area = element.closest('table')!.parentElement!
        return {
          spare: (cell.right - firstLine.at(-1)!.right) / chips[0].width,
          over: area.scrollWidth - area.clientWidth,
        }
      })
      expect(spare, '첫 줄 끝에 남은 자리(구성원 수)').toBeLessThan(1.2)
      expect(over).toBe(0)
      if (use !== PHONE) {
        const right = await list.evaluate((element) => element.closest('td')!.getBoundingClientRect().right)
        const next = await rowOf(page, team)
          .button(`${team} 삭제`)
          .evaluate((element) => element.getBoundingClientRect().left)
        expect(next - right, '구성원 칸과 삭제 단추 사이').toBeLessThan(44)
      }
    })

    test('이름이 같은 두 사람을 직분과 다른 소속으로 구분해 넣고 뺀다', async ({ page }) => {
      const name = addPerson(['예시 1팀'])
      runSql(`update public.people set title = '권사' where name = :'name';`, { name })
      runSql(`insert into public.people (name, title) values (:'name', '집사');`, { name })
      await open(page, '/people/units')
      const { row, button } = rowOf(page, '예시 2팀')
      await button('예시 2팀 구성원 추가').click()
      const search = row.getByRole('textbox', { name: '예시 2팀에 넣을 사람 찾기' })
      await search.fill(name)
      await expect(button(`${name} 권사 · 예시 1팀`)).toBeVisible()
      await button(`${name} 집사`).click()
      await expect(successToast(page).filter({ hasText: `${name}(집사) 님을 넣었어요` })).toBeVisible()
      await search.fill(name)
      await button(`${name} 권사 · 예시 1팀`).click()
      const deacon = button(`예시 2팀에서 ${name}(집사) 빼기`)
      await expect(deacon).toBeVisible()
      await expect(button(`예시 2팀에서 ${name}(권사 · 예시 1팀) 빼기`)).toBeVisible()
      await deacon.click()
      await expect(deacon).toHaveCount(0)
      const left = readJson<{ title: string }>(
        `select p.title from public.unit_members m join public.people p on p.id = m.person_id
          join public.unit_names n on n.unit_id = m.unit_id where p.name = :'name' and n.name = '예시 2팀'`,
        { name },
      )
      expect(left).toEqual([{ title: '권사' }])
    })

    test('이름, 직분, 소속이 같은 두 사람을 등록한 순서로 구분하고, 긴 소속도 넘치지 않는다', async ({ page }) => {
      const units = ['예시 1팀', '예시 2팀', '예시 3팀', '예시 4팀']
      const name = addPerson()
      runSql(`insert into public.people (name) values (:'name');`, { name })
      runSql(
        `insert into public.unit_members (unit_id, person_id) select n.unit_id, p.id from public.unit_names n
          cross join public.people p where p.name = :'name' and n.name = any(:'units'::text[]);`,
        { name, units: `{${units.join(',')}}` },
      )
      const ids = runSql(`select id from public.people where name = :'name' order by created_at;`, { name }).split('\n')
      await open(page, '/people/units')
      const { row, button } = rowOf(page, '예시 5팀')
      await button('예시 5팀 구성원 추가').click()
      await row.getByRole('textbox', { name: '예시 5팀에 넣을 사람 찾기' }).fill(name)
      const second = button(new RegExp(`^${name} 직분 없음 · 2번째 등록`))
      await expect(second).toHaveCount(1)
      await expectEasyToTap(second)
      const over = await page
        .getByRole('table')
        .evaluate(({ parentElement }) => parentElement!.scrollWidth - parentElement!.clientWidth)
      expect(over, '옆으로 넘친 폭').toBe(0)
      await second.click()
      await expect(button(new RegExp(`^예시 5팀에서 ${name}\\(직분 없음 · 2번째 등록`))).toBeVisible()
      const added = runSql(
        `select m.person_id from public.unit_members m join public.unit_names n on n.unit_id = m.unit_id
          join public.people p on p.id = m.person_id where p.name = :'name' and n.name = '예시 5팀';`,
        { name },
      )
      expect(added).toBe(ids[1])
      await page.goto(`/people?q=${name}`)
      await expect(page.getByText('2번째 등록', { exact: true })).toBeVisible()
    })

    test('저장 알림이 떠 있어도 위쪽 탭과 하단 메뉴가 눌린다', async ({ page }) => {
      const name = addPerson()
      await open(page, `/people?q=${name}`)
      await rowOf(page, name).row.getByRole('switch').click()
      const toast = successToast(page)
      await toast.getByRole('button', { name: '되돌리기', exact: true }).click({ trial: true })
      if (use === PHONE) await page.getByRole('link', { name: '섬김표' }).click({ trial: true })
      await page
        .getByRole('navigation', { name: '사람·팀' })
        .getByRole('link', { name: '팀·부서' })
        .click({ timeout: 3_000 })
      await expect(page).toHaveURL('/people/units')
      await toast.getByRole('button', { name: '되돌리기', exact: true }).click()
      await expect.poll(() => runSql(`select active from public.people where name = :'name';`, { name })).toBe('t')
    })

    test('표를 끝까지 내리면 마지막 사람이 보이고 옆으로 넘치지 않는다', async ({ page }) => {
      await open(page, '/people')
      const last = page
        .getByRole('row')
        .last()
        .getByRole('button', { name: / 삭제$/ })
      await last.scrollIntoViewIfNeeded()
      await last.click({ trial: true })
      const table = page.getByRole('table')
      const box = await table.evaluate((element) => {
        const area = element.parentElement!
        return { over: area.scrollWidth - area.clientWidth, bottom: area.getBoundingClientRect().bottom }
      })
      expect(box).toEqual({ over: 0, bottom: use === PHONE ? PHONE.viewport.height : DESKTOP.viewport.height })
    })
  })
}

test('그사이 다른 사람이 바꾼 이름은 덮어쓰지 않고 지금 값을 보여 준다', async ({ page }) => {
  const name = addPerson()
  await open(page, `/people?q=${name}`)
  const { row } = rowOf(page, name)
  const changed = newName('바뀐')
  runSql(`update public.people set name = :'changed' where name = :'name';`, { changed, name })
  await row.getByRole('textbox', { name: `${name} 이름` }).fill('덮어쓸 이름')
  await page.keyboard.press('Enter')
  await expect(errorToast(page)).toBeVisible()
  await expect(rowOf(page, changed).row.getByRole('textbox', { name: `${changed} 이름` })).toHaveValue(changed)
  expect(runSql(`select count(*) from public.people where name = '덮어쓸 이름';`)).toBe('0')
})

test('이름을 저장하는 중에 원래 이름으로 다시 고치면 마지막에 쓴 이름이 남는다', async ({ page }) => {
  const name = addPerson()
  await open(page, `/people?q=${name}`)
  const { row, state } = rowOf(page, name)
  const input = row.getByRole('textbox')
  const names: string[] = []
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/_serverFn/**', async (route) => {
    const body = route.request().postData() ?? ''
    if (route.request().method() === 'POST') names.push(body)
    if (names.length === 1) await held
    await route.fallback()
  })
  const box = await input.elementHandle()
  await box!.fill(`${name}바뀜`)
  await box!.press('Enter')
  await expect(state).toHaveText('이름 저장 중')
  await box!.fill(name)
  await box!.press('Enter')
  release()
  await expect(state).toHaveText('이름 저장됨')
  await expect.poll(() => names.length).toBe(2)
  await expect(rowOf(page, name).state).toHaveText('이름 저장됨')
  expect(runSql(`select count(*) from public.people where name = :'name';`, { name })).toBe('1')
})

test('팀 이름을 고치고 되돌려도 지난 이름과 예약된 이름이 남는다', async ({ page }) => {
  const word = newName('기록조')
  const unit = runSql(`insert into public.units (kind) values ('team') returning id;`)
  runSql(
    `insert into public.unit_names (unit_id, name, valid_from)
      values (:'unit', :'word' || '옛', '1900-01-01'), (:'unit', :'word', '2020-01-01'), (:'unit', :'word' || '새', '2999-01-01');`,
    { unit, word },
  )
  const saved = () =>
    readJson<{ name: string }>(`select name from public.unit_names where unit_id = :'unit' order by valid_from`, {
      unit,
    }).map(({ name }) => name)
  await open(page, '/people/units')
  const input = rowOf(page, word).row.getByRole('textbox', { name: `${word} 이름`, exact: true })
  await input.fill(`${word}고침`)
  await input.press('Enter')
  await expect.poll(saved).toEqual([`${word}옛`, `${word}고침`, `${word}새`])
  await undo(page)
  await expect.poll(saved).toEqual([`${word}옛`, word, `${word}새`])
})

test('오늘 받은 역할을 뺐다가 되돌려도 봉사할 수 없는 기간이 남는다', async ({ page }) => {
  const name = addPerson()
  runSql(
    `with added as (
      insert into public.duty_role_candidates (role_id, person_id, valid_from)
        select r.id, p.id, (now() at time zone 'Asia/Seoul')::date from public.duty_roles r cross join public.people p
        where r.name = '기도인도' and r.group_name = '금요심야' and p.name = :'name' returning id)
      insert into public.candidate_absences (candidate_id, date_from, date_to, note)
        select id, '2999-01-01', '2999-02-01', :'name' from added;`,
    { name },
  )
  await open(page, `/people?q=${name}`)
  const chip = rowOf(page, name).button(`${name} 금요심야 기도인도 역할 빼기`)
  await chip.click()
  await expect(chip).toHaveCount(0)
  expect(savedDuties(name)).toEqual([])
  await undo(page)
  await expect(chip).toBeVisible()
  expect(savedDuties(name)).toEqual(['금요심야 기도인도'])
  expect(runSql(`select count(*) from public.candidate_absences where note = :'name';`, { name })).toBe('1')
})

for (const { size, path, stops } of [
  { size: PHONE.viewport, path: '/people', stops: 60 },
  { size: { width: 195, height: 422 }, path: '/people', stops: 40 },
  { size: PHONE.viewport, path: '/people/units', stops: 60 },
]) {
  test(`${size.width}px ${path}에서 탭 키로 옮겨 간 칸을 하단 메뉴가 가리지 않는다`, async ({ page }) => {
    await page.setViewportSize(size)
    await open(page, path)
    const add = page.getByRole('button', { name: '사람 추가', exact: true })
    if (await add.isVisible()) await add.click()
    await expectFocusAboveMenu(page, stops)
  })
}

test('이름 끝에 공백만 넣고 나온 뒤에도 다음에 고친 이름이 저장된다', async ({ page }) => {
  const name = addPerson()
  await open(page, `/people?q=${name}`)
  const input = page.getByRole('row').last().getByRole('textbox')
  await input.fill(`${name} `)
  await input.press('Enter')
  await expect(input).toHaveValue(name)
  await input.fill(`${name}고침`)
  await input.press('Enter')
  await expect(rowOf(page, `${name}고침`).state).toHaveText('이름 저장됨')
  await page.reload()
  await expect(input).toHaveValue(`${name}고침`)
})
