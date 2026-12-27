import { describe, expect, it } from 'vitest'

import { canOpenModule, hasModuleRole, type Module } from './module'
import { ANONYMOUS, type Viewer } from './viewer'

const base = { id: 'expense', name: '지출', icon: null as never, roles: { writer: '작성자', approver: '승인자' } }
const open: Module = { ...base, release: 'open' }
const admin: Module = { ...base, release: 'admin' }
const dev: Module = { ...base, release: 'dev' }
const writer: Viewer = { ...ANONYMOUS, userId: 'u', role: 'pending', moduleRoles: { expense: ['writer'] } }

describe('canOpenModule', () => {
  it('역할이 없으면 공개한 메뉴도 열지 못한다', () => {
    expect(canOpenModule(open, ANONYMOUS, false)).toBe(false)
    expect(canOpenModule(open, { ...ANONYMOUS, isAdmin: true }, false)).toBe(false)
    expect(canOpenModule(open, writer, false)).toBe(true)
  })

  it('공개 단계를 지킨다', () => {
    expect(canOpenModule(admin, writer, false)).toBe(false)
    expect(canOpenModule(admin, { ...writer, isAdmin: true }, false)).toBe(true)
    expect(canOpenModule(dev, { ...writer, isAdmin: true }, false)).toBe(false)
    expect(canOpenModule(dev, writer, true)).toBe(true)
  })
})

describe('hasModuleRole', () => {
  it('요구한 역할 중 하나가 있어야 한다', () => {
    expect(hasModuleRole(open, writer, ['approver'])).toBe(false)
    expect(hasModuleRole(open, writer, ['approver', 'writer'])).toBe(true)
  })
})
