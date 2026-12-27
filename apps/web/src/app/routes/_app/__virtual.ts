import { existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { defineVirtualSubtreeConfig, physical } from '@tanstack/virtual-file-routes'

const MODULES = fileURLToPath(new URL('../../../../../../modules/', import.meta.url))

export default defineVirtualSubtreeConfig(
  readdirSync(MODULES)
    .filter((id) => existsSync(`${MODULES}${id}/src/routes`))
    .sort()
    .map((id) => physical(`/${id}`, `../../../../../../modules/${id}/src/routes`)),
)
