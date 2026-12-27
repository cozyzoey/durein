import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { MODULES } from './modules'

const root = (path: string) => fileURLToPath(new URL(`../../../../../${path}`, import.meta.url))
const folders = readdirSync(root('modules'), { withFileTypes: true }).filter((entry) => entry.isDirectory())
const appPaths = readdirSync(root('apps/web/src/app/routes')).map(
  (file) => file.replace(/^_app\./, '').split(/[._[]/)[0],
)

describe('MODULES', () => {
  it('modules 폴더마다 이름이 같은 메뉴가 하나씩 있다', () => {
    expect(MODULES.map((module) => module.id).sort()).toEqual(folders.map((entry) => entry.name).sort())
  })

  it.each(MODULES)('$id는 규칙에 맞는 id와 역할을 쓴다', ({ id, roles }) => {
    expect(id).toMatch(/^[a-z]+$/)
    expect(appPaths).not.toContain(id)
    expect(Object.keys(roles).length).toBeGreaterThan(0)
    for (const role of Object.keys(roles)) expect(role).toMatch(/^[a-z_]+$/)
  })
})
