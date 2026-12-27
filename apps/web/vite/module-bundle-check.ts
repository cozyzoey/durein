import { fileURLToPath } from 'node:url'

import type { Plugin, Rollup } from 'vite'

const MODULES = fileURLToPath(new URL('../../../modules/', import.meta.url))
const cleanId = (id: string) => id.replace(/^\0/, '').split('?')[0]

function moduleOf(id: string) {
  const path = cleanId(id)
  return path.startsWith(MODULES) ? path.slice(MODULES.length).split('/')[0] : null
}

function walk(start: string[], next: (id: string) => readonly string[]) {
  const seen = new Set(start)
  for (const id of seen) for (const child of next(id)) seen.add(child)
  return seen
}

function packageName(id: string) {
  return cleanId(id)
    .split('/node_modules/')
    .at(-1)!
    .match(/^(@[^/]+\/)?[^/]+/)![0]
}

export function findModuleLeaks(bundle: Rollup.OutputBundle, importsOf: (id: string) => readonly string[]) {
  const chunks = Object.values(bundle).filter((output) => output.type === 'chunk')
  const chunkImports = (file: string) => {
    const output = bundle[file]
    return output?.type === 'chunk' ? output.imports : []
  }
  const loadedBy = (chunk: Rollup.OutputChunk) =>
    [...walk([chunk.fileName], chunkImports)].flatMap((file) => {
      const output = bundle[file]
      return output?.type === 'chunk' ? output.moduleIds : []
    })
  const entryIds = new Set(chunks.filter((chunk) => chunk.isEntry).flatMap(loadedBy))
  const byModules = walk(
    chunks.flatMap((chunk) => chunk.moduleIds).filter((id) => moduleOf(id)),
    importsOf,
  )

  const leaks = new Set<string>()
  for (const chunk of chunks) {
    if (!chunk.facadeModuleId || !(chunk.isEntry || chunk.isDynamicEntry)) continue
    const owner = chunk.isEntry ? null : moduleOf(chunk.facadeModuleId)
    const allowed = walk([chunk.facadeModuleId], (id) =>
      importsOf(id).filter((child) => !moduleOf(child) || moduleOf(child) === owner),
    )
    for (const id of loadedBy(chunk)) {
      if (allowed.has(id) || !byModules.has(id) || (!chunk.isEntry && entryIds.has(id))) continue
      if (id.includes('/node_modules/')) leaks.add(`${packageName(id)} (${chunk.fileName})`)
      else if (!chunk.isEntry && moduleOf(id))
        leaks.add(`modules/${cleanId(id).slice(MODULES.length)} (${chunk.fileName})`)
    }
  }
  return [...leaks]
}

export function moduleBundleCheck(): Plugin {
  return {
    name: 'durein:module-bundle-check',
    apply: 'build',
    applyToEnvironment: (environment) => environment.name === 'client',
    generateBundle(_, bundle) {
      const leaks = findModuleLeaks(bundle, (id) => this.getModuleInfo(id)?.importedIds ?? [])
      if (leaks.length > 0) {
        this.error(
          `메뉴의 코드나 라이브러리가 다른 화면에 실렸다. 화면 컴포넌트 안에서만 import 한다.\n${leaks.join('\n')}`,
        )
      }
    },
  }
}
