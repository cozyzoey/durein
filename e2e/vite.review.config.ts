import { assertDevUrl } from './review-env.mjs'
import app from './vite.config.ts'

assertDevUrl(process.env.VITE_SUPABASE_URL)

export default { ...app, cacheDir: 'node_modules/.vite-review', nitro: { buildDir: 'node_modules/.nitro-review' } }
