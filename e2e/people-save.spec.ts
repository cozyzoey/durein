import type { Page } from '@playwright/test'

import {
  DESKTOP,
  errorToast,
  expect,
  expectEasyToTap,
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
  return { row, state: row.getByRole('status'), button: (label: string) => row.getByRole('button', { name: label }) }
}

async function open(page: Page, path: string) {
  await logInAs(page, { role: 'editor' })
  await page.goto(path)
  await expect(page.getByRole('button', { name: /^(사람 추가|만들기)$/ })).toBeEnabled()
}

async function undo(page: Page) {
  await successToast(page).getByRole('button', { name: '되돌리기', exact: true }).click()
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
