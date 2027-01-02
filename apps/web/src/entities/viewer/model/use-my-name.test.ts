import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { type AppRole, ANONYMOUS } from '@durein/platform/viewer'

const account = vi.hoisted(() => ({ displayName: '', role: 'reader' as AppRole }))

vi.mock('@durein/platform/use-viewer', () => ({
  useViewer: () => ({ viewer: { ...ANONYMOUS, userId: 'user', ...account }, ready: true }),
}))

async function nameFor(displayName: string) {
  const { useMyName } = await import('./use-my-name')
  account.displayName = displayName
  let name: string | undefined
  function Probe() {
    name = useMyName().name
    return null
  }
  renderToString(createElement(Probe))
  return name
}

describe('내 섬김을 찾을 때 쓰는 이름', () => {
  afterEach(() => {
    account.displayName = ''
    account.role = 'reader'
  })

  it.each([
    ['홍길동 집사', '홍길동'],
    ['홍길동 집사님', '홍길동'],
    ['홍길동 안수집사', '홍길동'],
    ['홍길동집사', '홍길동'],
    ['교인 7 권사', '교인 7'],
    ['홍길동 장로', '홍길동'],
    ['홍길동 목사님', '홍길동'],
    ['홍길동 사모', '홍길동'],
    ['홍길동 전도사', '홍길동'],
    ['홍길동 성도', '홍길동'],
    ['김철 집사', '김철'],
    ['홍길동안수집사님', '홍길동'],
  ])('"%s"에서 직분을 빼고 "%s"으로 찾는다', async (saved, expected) => {
    expect(await nameFor(saved)).toBe(expected)
  })

  it.each(['김철집사', '집사', '김사모', '이장로', '교인 1', '홍길동', ''])(
    '"%s"은 자르지 않고 그대로 찾는다',
    async (saved) => {
      expect(await nameFor(saved)).toBe(saved)
    },
  )

  it('거절된 계정의 이름으로는 찾지 않는다', async () => {
    account.role = 'rejected'
    expect(await nameFor('홍길동')).toBe('')
  })
})
