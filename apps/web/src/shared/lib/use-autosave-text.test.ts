import { act, createElement } from 'react'
import type { Root } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { builtinEnvironments } from 'vitest/runtime'

import { useAutosaveText } from './use-autosave-text'

type Save = { next: string; seen: string; finish: (ok: boolean, savedByOther?: string) => Promise<void> }

let teardown: () => unknown = () => {}
let root: Root
let field: ReturnType<typeof useAutosaveText>
let saved = 'A'
let saves: Save[] = []
let onScreen = true

function onSave(next: string, seen: string) {
  return new Promise<boolean>((resolve) => {
    saves.push({
      next,
      seen,
      finish: (ok, savedByOther) =>
        act(async () => {
          saved = savedByOther ?? (ok ? next : saved)
          render()
          resolve(ok)
        }),
    })
  })
}

function render() {
  root.render(onScreen ? createElement(Field) : null)
}

function Field() {
  const current = useAutosaveText(saved, onSave, (text) => text.trim())
  Object.assign(field, current)
  return null
}

const type = (text: string) => act(async () => field.setDraft(text))
const leave = (options?: { again?: boolean }) => act(async () => void field.commit(options))
const goAway = () =>
  act(async () => {
    onScreen = false
    render()
  })
const sent = () => saves.map(({ next, seen }) => `${seen}>${next}`)

beforeAll(async () => {
  const environment = await builtinEnvironments['happy-dom'].setup(globalThis, {})
  teardown = () => environment.teardown(globalThis)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  await import('react-dom/client')
})

beforeEach(async () => {
  const { createRoot } = await import('react-dom/client')
  field = {} as typeof field
  saved = 'A'
  saves = []
  onScreen = true
  root = createRoot(document.createElement('div'))
  await act(async () => render())
})

afterEach(() => act(async () => root.unmount()))

afterAll(async () => {
  vi.unstubAllGlobals()
  await teardown()
})

test('저장 중에 원래 값으로 고치면 순서대로 저장한다', async () => {
  await type('B')
  await leave()
  await type('A')
  await leave()
  expect(sent()).toEqual(['A>B'])
  await saves[0].finish(true)
  expect(sent()).toEqual(['A>B', 'B>A'])
  await saves[1].finish(true)
  expect(field.draft).toBe('A')
  expect(field.dirty).toBe(false)
})

test('앞선 저장이 실패해도 이어서 쓴 값은 남고 저장된 값을 기준으로 저장한다', async () => {
  await type('B')
  await leave()
  await type('D')
  await saves[0].finish(false)
  expect(field.draft).toBe('D')
  await leave()
  expect(sent()).toEqual(['A>B', 'A>D'])
})

test('앞선 저장이 끝나기 전에 칸을 벗어났어도 실패 뒤에 이어서 저장한다', async () => {
  await type('B')
  await leave()
  await type('D')
  await leave()
  await saves[0].finish(false)
  expect(sent()).toEqual(['A>B', 'A>D'])
  await saves[1].finish(true)
  expect(field.refused).toBe(false)
  expect(saved).toBe('D')
})

test('저장 중에 공백만 고친 뒤 다시 쓴 값도 앞선 저장을 기준으로 저장한다', async () => {
  await type('B')
  await leave()
  await type('B ')
  await leave()
  await type('D')
  await saves[0].finish(true)
  expect(field.draft).toBe('D')
  await leave()
  expect(sent()).toEqual(['A>B', 'B>D'])
})

test('저장 중에 쓰던 값을 버리고 새로 써도 앞선 저장을 기준으로 저장한다', async () => {
  await type('B')
  await leave()
  await act(async () => field.reset())
  await type('D')
  await leave()
  await saves[0].finish(true)
  expect(sent()).toEqual(['A>B', 'B>D'])
})

test('쓰는 동안 저장된 값이 바뀌어도 쓰기 시작할 때 본 값을 기준으로 보낸다', async () => {
  await type('B')
  saved = 'C'
  await act(async () => render())
  await leave()
  expect(sent()).toEqual(['A>B'])
})

test('다른 사람 값 때문에 거절되면 다시 저장을 눌러야만 보낸다', async () => {
  await type('B')
  await leave()
  await saves[0].finish(false, 'C')
  expect(field.refused).toBe(true)
  await leave()
  await type('BB')
  await leave()
  document.dispatchEvent(new Event('visibilitychange'))
  expect(sent()).toEqual(['A>B'])
  await leave({ again: true })
  expect(sent()).toEqual(['A>B', 'C>BB'])
  await saves[1].finish(true)
  expect(field.dirty).toBe(false)
})

test('거절된 값은 화면을 떠날 때 보내지 않는다', async () => {
  await type('B')
  await leave()
  await saves[0].finish(false, 'C')
  await goAway()
  expect(sent()).toEqual(['A>B'])
})

test('저장 중에 쓴 값은 화면을 떠나도 이어서 보낸다', async () => {
  await type('B')
  await leave()
  await type('D')
  await goAway()
  await saves[0].finish(true)
  expect(sent()).toEqual(['A>B', 'B>D'])
})

test('거절된 값을 버리고 지금 값을 보며 새로 쓰면 바로 저장한다', async () => {
  await type('B')
  await leave()
  await act(async () => field.reset())
  await saves[0].finish(false, 'C')
  await type('D')
  await leave()
  expect(sent()).toEqual(['A>B', 'C>D'])
})

test('공백만 고치고 나온 뒤에도 다음에 고친 값을 계속 저장한다', async () => {
  await type('A ')
  await leave()
  expect(field.draft).toBe('A')
  await type('D')
  await leave()
  await saves[0].finish(true)
  await type('D ')
  await leave()
  await type('E')
  await leave()
  await saves[1].finish(true)
  expect(sent()).toEqual(['A>D', 'D>E'])
  expect(field.dirty).toBe(false)
})
