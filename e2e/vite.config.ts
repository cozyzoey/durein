import app from '../apps/web/vite.config.ts'

export default { ...app, cacheDir: 'node_modules/.vite-e2e', optimizeDeps: { include: ['@supabase/ssr'] } }
