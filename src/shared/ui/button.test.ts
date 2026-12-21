import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Button } from './button'

describe('Button', () => {
  it('asChild 로 자식 요소에 스타일을 입힌다', () => {
    const html = renderToString(createElement(Button, { asChild: true }, createElement('a', { href: '/x' }, '이동')))
    expect(html).toMatch(/^<a [^>]*data-slot="button"/)
  })

  it('pending 이면 스피너를 함께 그린다', () => {
    const html = renderToString(createElement(Button, { pending: true }, '저장'))
    expect(html).toContain('data-spinner')
    expect(html).toContain('disabled')
  })
})
